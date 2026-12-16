<!-- PL: Wynik R-227 (noc D-273, przebieg 4, 16.12; bramka sesji głównej zielona po poprawce, recenzja PASS w rundzie
1, ticket zamknięty): nowy moduł
`src/git-names.ts` trzyma wzorce identyfikatora SHA-1, identyfikatora obu skrótów, krótkiego identyfikatora, ich teksty,
wzorzec nazwy projektu i `refs/heads/main`, a `ROOT_NODE` z `src/platform/engine-install.ts` jest jedyną stałą ścieżki
Node'a roota. Wszystkie kopie w `seat/`, `src/job/`, `src/project/`, `src/integrations/`, `src/research/` i Picture czytają
je stamtąd, `inheritedPlanning` sprawdza `JOB_ID`, a skan T-25 w `test/structure.test.ts` zabrania literałów poza tymi
modułami z jednym wyjątkiem (`ASKED_SHA` kanału właściciela). Test skanu padał przy `e683ea81`. Bramka sesji głównej
padła na nieaktualnym imporcie `COMMIT` w `adrian-rebuild/tools/seat-check.mjs`, a poprawki znalazły jeszcze import
`PROJECT_NAME` i własną kopię `ROOT_NODE` z nieaktualnym cytatem; narzędzie czyta teraz wszystkie trzy z jednego modułu
(decyzje 2–4), a jego testy przechodzą. -->

# R-227 outcome

## What was done

1. **The module** (Change 1, Decision 1). `src/git-names.ts` holds `SHA1_ID_TEXT` (`[0-9a-f]{40}`), `SHORT_ID_TEXT`
   (`[0-9a-f]{7,40}`), a private SHA-256 text, and the patterns built from them: `SHA1_ID`, `OBJECT_ID` (40 or 64,
   the same source as the two old copies) and `SHORT_ID`; `PROJECT_NAME` (moved from `src/project/published-copy.ts`,
   the same pattern) and `MAIN_REF` (`refs/heads/main`). Its header says what each caller takes and why; it imports
   nothing and holds no I/O.
2. **The callers read it** (Change 2), each with what it took at `e683ea81`:
   - `OBJECT_ID` (40 or 64): `seat/main-watch.ts` (its `OID` goes; `heldTip`, `keptTips`, `reach`, `readDeletion`) and
     `src/job/read-only.ts` (its local `COMMIT` goes; the start state's `head` and branch `tip`).
   - `SHA1_ID` (40): `src/job/record.ts` (its exported `COMMIT` goes; `commitOf` reads `SHA1_ID`, with `COMMIT`'s doc
     comment), its five importers `src/research/requests.ts`, `src/project/check-records.ts`,
     `src/project/published-copy.ts`, `src/project/project-wake.ts`, `seat/owner-channel.ts`; `seat/deploy.ts`
     (`FULL_SHA` goes); `resolveCommit` (`src/project/git.ts`); the poller's PR refs
     (`src/integrations/github-poller.ts`); the review match (`src/integrations/github-review.ts`); Picture's plant
     revision (`src/picture/picture-model.ts`), which lower-cases the value first and then tests `SHA1_ID`, the same set
     of strings as `/^[0-9a-fA-F]{40}$/` (only `A`-`F` lower-case to `a`-`f`, and the length stays), with the same
     lower-cased value kept.
   - `SHA1_ID_TEXT`: the coverage rule's `REPLAYED` and `LANDED_OWNER` (`src/project/coverage-rule.ts`), now
     `new RegExp` of the same source.
   - `SHORT_ID` and `SHORT_ID_TEXT` (7–40): the record's review sha (`REVIEW_SHA` goes; its comment stands at the read),
     the verdict's `FIRST` (`src/job/verdict.ts`) and the research sources' `REPOSITORY_AT` and `REPOSITORY_FILE`
     (`src/research/sources.ts`).
   - `PROJECT_NAME`: `seat/main-watch.ts` (its `PROJECT` goes), `src/project/published-copy.ts` and
     `seat/owner-channel.ts`, which import it from `src/git-names.ts`.
   - `MAIN_REF`: the `MAIN` constants of `src/project/main-move.ts`, `src/job/prior-findings.ts`, `src/job/spec-only.ts`
     and `src/project/owner-view.ts` go, as do the `REMOTE_MAIN` of `seat/main-watch.ts` and `seat/owner-channel.ts` and
     the inline literal of `holdHeader` (`src/project/project-wake.ts`); each constant's reason moved to its use or to
     the function's doc comment. `mainGuardText` (`src/project/main-guard.ts`) interpolates the ref in its comment line
     and its `[ "$ref" = … ]` line, so the hook's text is byte for byte the same (`test/project/main-guard.test.ts`
     passes).
3. **Root's Node** (Change 3). `ROOT_NODE` of `src/platform/engine-install.ts` is read by `sweepUnits` and `usageUnits`
   (`src/platform/systemd-units.ts`, its `NODE` goes), `seat/github-setup.ts` (its `NODE` goes),
   `seatDefaults.node` of `src/integrations/github-doctor.ts`, the five unit commands of `seat/units.ts` (`ALERTS_RUN`,
   `OWNER_RUN`, `githubUnits`, `RESEARCH_RUN`, `RESEARCH_RUNNER`), the egress proxy's unit (`seat/egress.ts`) and the
   owner channel's `HELPER`. `ROOT_NODE`'s doc comment names its readers. The units' text does not change (the units,
   egress, owner channel, GitHub setup and systemd-units tests pass unchanged).
4. **The job id** (Change 4). `inheritedPlanning` (`src/project/planning.ts`) tests `JOB_ID` of `src/job/id.ts`.
5. **The scan** (Change 5), `test/structure.test.ts` after the 429 scan: `literalsOf` reads every string, template and
   regular-expression literal through the syntax tree (comments hold none; a regular expression's `\/` reads as `/`),
   and `gitNameCopies` finds, outside each form's module, a hex class in lower case or either case with a count that
   ends at 40 or 64 (so `{40}`, `{64}`, `{7,40}`, `{12,40}`), the project name's pattern and `refs/heads/main` outside
   `src/git-names.ts`, and `/usr/bin/node` outside `src/platform/engine-install.ts`. `GIT_NAME_EXCEPTIONS` holds one
   literal with its reason, `ASKED_SHA` of `seat/owner-channel.ts` (`/^[0-9a-f]{12,40}$/`: the owner's commit to hold or
   to land, the alert's 12 digits or the whole id, a range no other caller takes); the scan compares the list both ways,
   so a listed literal no file holds fails it. The self-test's fixture holds each form in a regular expression, a
   string and a template, each module, a comment, an unrelated hex count, a listed literal and a listed literal that is
   gone.
6. **Tests** (Change 6):
   - `test/git-names.test.ts` (5 tests): `SHA1_ID`, `OBJECT_ID`, `SHORT_ID` and `PROJECT_NAME` on one table each (6, 7,
     12, 40, 41, 63, 64, 65 digits, upper case, a trailing newline, a non-hex letter, nothing), and the two texts inside
     a longer pattern.
   - `test/seat/main-watch.test.ts`: a SHA-256 remote (`git init --bare --object-format=sha256`), with a copy of the same
     hash in the watcher's place, is held and followed at 64-digit tips; a tip that `ls-remote` names in upper case or
     with 63 digits is out of reach and never fetched.
   - `test/job/read-only.test.ts`: a judge's start state in a SHA-256 repository (64-digit HEAD and branch tip) reads as
     `same`; a start state whose HEAD has 40 or 64 digits reads (`same`, `changed`), and one in upper case, with 39
     digits or with a newline after is `unproven` for its `head`.
   - `test/seat/deploy.test.ts`: the entry point refuses a 64-digit id with exit 2, `BAD_ARGUMENT`, as it refuses a
     short SHA.
   - `test/project/planning.test.ts` (new, 2 tests): a job id of the token form and of the older 4-digit form inherits
     its record's root and repository; `../escape`, `..` and `escape` inherit nothing, though `.limen/escape/` and
     `.limen/jobs/escape/` hold a record of the worktree.
7. **The ratchets** (Change 7): this change removes no handler, suppression, write site, cast, `throw new Error(` or
   `JSON.parse`, so no baseline of `test/structure.test.ts` moves; none rises (AC-2 passes).
8. **The gate fix** (Decisions 2–4). `adrian-rebuild/tools/seat-check.mjs` read three of the facts this ticket moved,
   which the facts did not list; each now comes from the one module, and the tool keeps what it accepted:
   - Decision 2: the main session's gate found its `import { COMMIT, unregisteredArchive } from
     "../../src/job/record.ts"`, a sixth importer of the removed `COMMIT`. It imports `SHA1_ID` from `src/git-names.ts`
     (the 40 hex that check 5.1 takes in the folder name a project's published copy links to) and keeps `unregisteredArchive` from `record.ts`.
   - Decision 3: the first fix run then found its `PROJECT_NAME` import from `src/project/published-copy.ts`, which
     Deviation 3 moved. It imports `PROJECT_NAME` from `src/git-names.ts` beside `SHA1_ID`, as `seat/owner-channel.ts`
     does.
   - Decision 4: the second fix run then found its own `const ROOT_NODE = "/usr/bin/node"`, whose comment cited
     `seat/units.ts` for a literal the file no longer holds. It imports `ROOT_NODE` from
     `src/platform/engine-install.ts` (beside `BRIDGE`, `CLAUDE_CODE`, `engineInstall` and `PI`) and drops its copy and
     that comment; its two uses in check 5.3 (the line's title and the `realpath` of root's Node) keep the name and the
     value. `FORCED_COMMAND` stays: it quotes the key line of `docs/seat/README.md`. No other test of
     `test-seat-check.mjs` broke. The file's Polish summary names the three imports.

## Proof

From the repository root, by D-161 (a) without the full gate; plain `node --test`, so `TMPDIR` is `/tmp`.

| Command | Exit | Counts |
|---|---|---|
| AC-1: `node --test test/git-names.test.ts test/seat/main-watch.test.ts test/job/read-only.test.ts test/seat/deploy.test.ts test/job/record.test.ts test/job/verdict.test.ts test/research/sources.test.ts test/project/coverage-rule.test.ts test/seat/units.test.ts test/seat/egress.test.ts test/seat/owner-channel.test.ts test/seat/github-setup.test.ts test/integrations/github-doctor.test.ts test/platform/systemd-units.test.ts` | 1 | 472 / 473 pass; the one failure is `/tmp`'s, Open point 2 |
| AC-2: `node --test test/structure.test.ts test/registry.test.ts` | 0 | 141 / 141 pass |
| AC-3: `npx tsc --noEmit` | 0 | |
| AC-4: `npx biome check --error-on-warnings src seat hook bin test` | 0 | 471 files |
| `node --test test/project/planning.test.ts test/picture/picture-model.test.ts test/project/git.test.ts test/project/main-guard.test.ts test/project/owner-view.test.ts test/project/project-wake.test.ts test/project/published-copy.test.ts test/research/requests.test.ts test/integrations/github-poller.test.ts test/integrations/github-review.test.ts test/job/spawning.test.ts test/job/continuation.test.ts test/job/filing.test.ts test/job/land-conditions.test.ts test/job/landing.test.ts test/job/criteria-runs.test.ts test/job/finalize.test.ts` (the other changed callers and the readers of `inheritedPlanning`) | 0 | 302 / 302 pass |
| `node --test --test-concurrency=4 test/cli/ask.test.ts test/cli/spawn.test.ts test/cli/group.test.ts test/cli/replay.test.ts test/cli/continue.test.ts test/runtime/hold-step.test.ts test/runtime/owner-step.test.ts test/runtime/checks-step.test.ts test/runtime/quality-step.test.ts test/seat/alerts.test.ts test/research/sources.test.ts` (jobs' environments with real ids, `main`'s moves, the project wakes, the watcher through the alerts) | 0 | 523 / 523 pass |
| `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-227-doctor-at-head.txt test/integrations/github-doctor.test.ts` (the doctor's file at `e683ea81` in the gate's private `TMPDIR`) | 1 (passes at HEAD) | 16 / 16 pass |
| `node adrian-rebuild/tools/check.mjs` | 0 | |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | |

The gate fix (What was done 8), each run in order; the first three rows are recorded in the ticket's Decisions 2–4:

| Run | Command | Exit | Result |
|---|---|---|---|
| The main session's gate | `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-227.gate` | 1 | `npm run check` passed (4369 tests, 0 failed); the tools' tests failed in `adrian-rebuild/tools/test-seat-check.mjs` (516 of 517 pass): `SyntaxError: The requested module '../../src/job/record.ts' does not provide an export named 'COMMIT'` |
| Fix run 1 (Decision 2: `SHA1_ID`) | `node --test adrian-rebuild/tools/test-seat-check.mjs` | 1 | the file does not load: `SyntaxError: The requested module '../../src/project/published-copy.ts' does not provide an export named 'PROJECT_NAME'` |
| Fix run 2 (Decision 3: `PROJECT_NAME`) | `node --test adrian-rebuild/tools/test-seat-check.mjs` | 1 | one test fails, "every citation of a repository file names a subject that stands in that file, and none cites a line": ``seat-check.mjs:185: seat/units.ts does not hold `/usr/bin/node` `` |
| Fix run 3 (Decision 4: `ROOT_NODE`) | `node --test adrian-rebuild/tools/test-seat-check.mjs` | 0 | 356 / 356 pass |
| Fix run 3 | `npx tsc --noEmit` | 0 | |
| Fix run 3 | `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| Fix run 3 | `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files |

By D-161 (a) the fix runs did not run the full gate again; the main session ran it after fix run 3:

| Run | Command | Exit | Result |
|---|---|---|---|
| The main session's gate, again | `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-227.gate` | 0 | `npm run check` 4369 / 4369 pass, in the gate's private `TMPDIR` (so Open point 2's doctor test passes); the tools' tests 872 / 872 pass |

## Fails before

The implementer's run of the scan at `e683ea81`'s code, with the scan written and before any change of `src/` or
`seat/`: `node --test --test-name-pattern="Git-name scan|Git's id" test/structure.test.ts` → exit 1, 1 / 2 pass. The
self-test passed; "T-25: outside src/git-names.ts no file of src/, hook/, bin/ or seat/ holds Git's id, project name or
main ref patterns, nor root's Node outside the engine's install, but the listed literals" failed with `added` holding
36 literals and `gone` none:

```
seat/deploy.ts:30: /^[0-9a-f]{40}$/
seat/egress.ts:211: /usr/bin/node /opt/limen/seat/egress-proxy.ts run
seat/github-setup.ts:68: /usr/bin/node
seat/main-watch.ts:81: /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/
seat/main-watch.ts:83: /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/
seat/main-watch.ts:88: refs/heads/main
seat/owner-channel.ts:104: /usr/bin/node
seat/owner-channel.ts:112: refs/heads/main
seat/units.ts:36: /usr/bin/node /opt/limen/seat/alerts.ts run
seat/units.ts:134: /usr/bin/node /opt/limen/seat/owner-channel.ts run
seat/units.ts:235: /usr/bin/node
seat/units.ts:268: /usr/bin/node /opt/limen/seat/research-account.ts scan
seat/units.ts:285: /usr/bin/node /opt/limen/seat/research-account.ts run
src/integrations/github-doctor.ts:61: /usr/bin/node
src/integrations/github-poller.ts:597: /^[0-9a-f]{40}$/
src/integrations/github-poller.ts:598: /^[0-9a-f]{40}$/
src/integrations/github-review.ts:201: /^[0-9a-f]{40}$/
src/job/prior-findings.ts:26: refs/heads/main
src/job/read-only.ts:35: /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/
src/job/record.ts:665: /^[0-9a-f]{40}$/
src/job/record.ts:2013: /^[0-9a-f]{7,40}$/
src/job/spec-only.ts:16: refs/heads/main
src/job/verdict.ts:42: /^(PASS|FAIL) ([0-9a-f]{7,40})$/
src/picture/picture-model.ts:834: /^[0-9a-fA-F]{40}$/
src/platform/systemd-units.ts:54: /usr/bin/node
src/project/coverage-rule.ts:26: /^replay ([0-9a-f]{40})$/
src/project/coverage-rule.ts:31: /^land-owner ([0-9a-f]{40})$/
src/project/git.ts:317: /^[0-9a-f]{40}$/
src/project/main-guard.ts:166: # It judges only the lines of refs/heads/main: git gives one to every move of main through HEAD, so a line
src/project/main-guard.ts:179: \t[ "$ref" = refs/heads/main ] || continue
src/project/main-move.ts:27: refs/heads/main
src/project/owner-view.ts:35: refs/heads/main
src/project/project-wake.ts:292: refs/heads/main
src/project/published-copy.ts:61: /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/
src/research/sources.ts:49: /^(.+)@([0-9a-f]{7,40})$/
src/research/sources.ts:53: /^(.+?)@([0-9a-f]{7,40}):(.*)$/
```

The implementer's `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-227.fails-implementer`
→ exit 0: "test/job/read-only.test.ts, test/seat/deploy.test.ts, test/seat/main-watch.test.ts, test/structure.test.ts,
test/git-names.test.ts, test/project/planning.test.ts fail at HEAD (exit 1)", 198 / 202 pass. The four failures:

- `test/git-names.test.ts`: the file (`ERR_MODULE_NOT_FOUND` for `src/git-names.ts`).
- `test/project/planning.test.ts`: "a job id with a path separator, .. alone, or a name of no job's form inherits
  nothing, …": `escape` inherited `{ root }` (Change 4's narrowing; `../escape` and `..` gave undefined at HEAD too).
- `test/structure.test.ts`: the scan above, and "T-29: every test file sits at its subject, …", since
  `test/git-names.test.ts` has no subject at HEAD.

The main session's run after the gate fix, `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-227.fails` → exit 0: "test/job/read-only.test.ts, test/seat/deploy.test.ts,
test/seat/main-watch.test.ts, test/structure.test.ts, test/git-names.test.ts, test/project/planning.test.ts fail at HEAD
(exit 1)", 198 / 202 pass, the same four failures:

- `✖ test/git-names.test.ts` (the file does not load at HEAD);
- `✖ a job id with a path separator, .. alone, or a name of no job's form inherits nothing, though the folders two of
  them name hold a record of the worktree`;
- `✖ T-25: outside src/git-names.ts no file of src/, hook/, bin/ or seat/ holds Git's id, project name or main ref
  patterns, nor root's Node outside the engine's install, but the listed literals` (`added` holds the 36 literals
  above, `gone` none);
- `✖ T-29: every test file sits at its subject, but the files that test the repository` (`test/git-names.test.ts`).

The main watcher's, the read-only check's and deploy's new tests pass at HEAD, by design: they pin what each caller
took at `e683ea81` (the ticket's Risk), so they fail only if the fold widened or narrowed one. The tool counts their
files as failing at HEAD because each shares a run with a failing file.

## Deviations from the ticket

1. **The scan's form is wider than the three texts Change 5 lists:** a hex class in lower case or either case whose count
   ends at 40 or 64. So it also finds `ASKED_SHA`'s `{12,40}` and Picture's `[0-9a-fA-F]{40}`, the forms Change 2 says
   either read the module or stay as an exception: Picture reads `SHA1_ID` (lower-cased first), and `ASKED_SHA` is the
   one exception. With the three texts alone, neither would be found, and an exception for them would be unused.
2. **The held name's digits** (`HELD_NAME` of `src/project/replaying.ts`, `[0-9a-f]{${HELD_DIGITS}}`) neither reads the
   module nor stands in the exception list: its count is a substitution, `HELD_DIGITS` (12), so no literal holds an id's
   length, and it names the held branch, not an object id.
3. **`PROJECT_NAME` moves** to `src/git-names.ts` (Change 1 lists it in the module); `src/project/published-copy.ts`
   imports it from there, and `seat/owner-channel.ts` imports it from `src/git-names.ts`, not through the published copy.
4. **The planning inheritance narrows** (Change 4): a value of no job's form, `escape` in the test, inherited when a
   record of the worktree stood at `.limen/jobs/escape/`; it inherits nothing now. `..` alone passed the old pattern and
   inherited nothing only because `.limen/` holds no `record.json`; `JOB_ID` refuses it by its form.
5. **Comments move with the constants:** the reasons of the removed `MAIN` constants and of `REVIEW_SHA` now stand at
   their uses or in the function's doc comment; `ROOT_NODE`'s and `ASKED_SHA`'s doc comments name the one constant and
   the scan's exception.

## Unmeasured

No metric of `plan.md` → `## Measurement` (M-01–M-15) measures this change. Seat-only, `unmeasured` with no M-NN: the
units' text after a deployment (the renderers' tests show the same text), and the main watcher against a real SHA-256
remote on GitHub's side.

## Open points

1. The watcher makes its copy with `git init --bare` and git's default hash, so `OBJECT_ID`'s 64 digits serve a copy of
   SHA-256 only; whether a SHA-1 copy can fetch from a SHA-256 remote was not run here (guessed: git refuses a fetch
   across two hashes). The new test puts a SHA-256 copy in place before the first run and says so.
2. `test/integrations/github-doctor.test.ts`: "the private poller state line passes a root of the state at 0710 or 0700
   and asks to repair one at 0750" fails in a plain `node --test` run (`[false, …]` for 0710 and 0700), since
   `checkPollerState`'s `safeParents` refuses the world-writable `/tmp` above the test's state folder. This change does
   not touch `checkPollerState` or `safeParents` (its diff of the file is `seatDefaults.node` and its import); the file
   passes 16 / 16 at `e683ea81` in the gate's private `TMPDIR` (the fails-before run above). The main session's gate
   ran it in that `TMPDIR` after the change, and it passed (4369 / 4369, Proof).
3. `src/project/git.ts:195` reads `git log`'s commit lines with `/^commit [0-9a-f]+$/gm`, an id of any length; it is not
   among the ticket's facts, and the scan does not find it (no count).
4. The scan reads `src/`, `hook/`, `bin/` and `seat/` (Change 5), not `adrian-rebuild/tools/`, so the three stale reads
   of `seat-check.mjs` came out only through its own test file. The tool still writes its own copies of two facts this
   ticket folds, which break none of its tests and so stay under Decision 4: the SHA-1 id in `FROM_DETACHED`
   (`/^checkout: moving from [0-9a-f]{40} to /`) and in `SHA` (`/^[0-9a-f]{40}$/`, an argument pattern of its
   `READ_ONLY` list), and `"refs/heads/main"` in its `READ_ONLY` list and its checks' git commands. Its two
   `[0-9a-f]{64}` patterns are the `--sha256` of `limen handoff show`, an archive's digest (`src/registry.ts`), not a Git id. Whether the tool
   reads these from `src/git-names.ts` too is for a later ticket.
5. `ROOT_NODE`'s doc comment (`src/platform/engine-install.ts`) lists its readers, which the next reader makes stale
   (review round 1, note 4); its reason and its pointer to the scan stand. The part of R-082 that next touches the file
   may cut the list to the pointer (T-30 (1)).
