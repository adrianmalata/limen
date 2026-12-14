<!-- PL: Wynik R-083 (14.12): trzy skany T-29 w `test/structure.test.ts` (położenie pliku testu
przy przedmiocie, brak plików `s<N>-`/`u<N>-`, najwyżej jeden identyfikator w nazwie testu) startują jako zapadki z
listami UNPLACED, NUMBERED i MANY_IDENTIFIERS, które mogą tylko maleć; skan identyfikatorów z `test/boundary.test.ts`
odchodzi. Siedem plików `u<N>-` przeszło do plików swoich przedmiotów z niezmienioną nazwą i treścią każdego testu, a
każdy zapisany lub przeniesiony plik otwiera jedna linia. Dwie zapadki padały przed zmianą na siedmiu plikach `u`;
bramka sesji głównej 4201/4201, recenzja PASS w rundzie 1. Stan: zamknięty. -->

# R-083 outcome

## What was done

1. **The scans of T-29** (Change 1, `test/structure.test.ts`, written first). Six tests at the end of the file:
   - (a) `placed(path, subjects)` follows the placement rule of Change 1 (a). A path `test/<p>.test.ts` is placed when
     one of these holds:
     - `src/<p>.ts` is known to git;
     - `<p>` starts with `hook/`, `seat/` or `bin/` and names a known `.ts` or `.mjs` file, a file with no extension
       under `bin/`, or a folder there (`hook/entry/` for `test/hook/entry.test.ts`, Decision 1);
     - `test/<p>.ts` or `test/<p>.mjs` exists, which is a helper's test beside its helper;
     - `<p>` is `cli/<name>`, where `<name>` is a registry command with its words joined by `-`, or a registry group.

     A registry group here is the first word of a two-word command name. `REPOSITORY_TESTS` lists
     `test/structure.test.ts` and `test/templates.test.ts`, each with its reason. `UNPLACED` lists the 18 files of fact
     5, each with the part that places it (R-241 to R-245). "T-29: every test file sits at its subject, except the
     listed ones" asserts that the unplaced test files equal both lists together, so a stale entry fails as well.
     "the placement rule places each form of a subject and no near miss of one" has one case for each placed form and
     one for each near miss. The near misses are a `src/` mirror under another folder, an `.mjs` file of `src/`, a
     `.json` file of `hook/`, a missing hook file, a `.sh` file of `bin/`, a subfolder of a `seat/` file,
     `cli/sweep`, an unregistered `cli/show`, a nested `cli/seat/sweep` and an `s<N>-` file.
   - (b) `numberedFiles` matches a file name that starts with `s<N>-` or `u<N>-` at any depth. "T-29: no test file is
     named s<N>- or u<N>-, except the listed ones" runs it over every file of `test/` against `NUMBERED`, the seven
     `s` files, each also on `UNPLACED`. Its doc comment says that R-245 ends the list (D-270 (3)). It has one fixture
     test of its own.
   - (c) `identifiersOf(name, indexes, codes)` collects the identifiers of a test name, each one once:
     - a T-NN, A-NNN, D-NNN or R-NNN that resolves (`resolvesIn`): T-NN and A-NNN by their `### ` heading in
       `taste.md` and `audit.md`, D-NNN by its dated entry in `plan.md`, R-NNN by its row in `plan.md`;
     - a declared code: `SHARED_CODES` and every code that `thrownCodes` reads over `src/` and `hook/`.

     An environment name, a Git name or another constant is not an identifier. "T-29: a test name holds at most one
     identifier, except the listed ones" reads every test name of `test/` with `testCases`. It compares the names with
     more than one identifier, as a set, with `MANY_IDENTIFIERS`, which holds today's 10 names (R-248 ends the list).
     It has one fixture test of its own. The old scan of `test/boundary.test.ts` (`IDENTIFIER` and its test) is
     removed.
2. **The moves** (Change 2). Each test keeps its name and body; the one change is the comment that Change 2 itself
   orders.
   - `git mv`: `test/u1-ticket-diagnostics.test.ts` → `test/spec/tickets.test.ts`;
     `test/u6-frontmatter.test.ts` → `test/picture/frontmatter.test.ts`.
   - `git rm` (the tests join an existing file): `u4` → `test/job/wake-delivery.test.ts`, `u5` →
     `test/runtime/stream.test.ts`, `u7` → `test/job/job.test.ts`, `u10` → `test/project/git.test.ts` (its
     `// regression: 43c01cf` stays above the test), and `u11` → `test/picture/activity.test.ts` (its comment of
     line 132 now says "it goes under its team job", N8).
   - New file: `test/picture/markdown.test.ts` holds the `inlineText` test from `u6`, with its R-080 comment (N8). The
     main session added it to the index (`git add`) before the gate.
3. **`src/`** (Change 3): the three `test.file` entries of `src/limit-registry.ts` name `test/picture/activity.test.ts`,
   and the doc comment of `inlineText` (`src/picture/markdown.ts`) names `test/picture/markdown.test.ts`.
4. **Opening lines** (Change 4, T-29 (5)). Each of the 11 files opens with one line of at most 120 characters on what it
   tests. `test/boundary.test.ts` already had one.

   Some sentences of the old openings said why a test exists, so they now stand above that test:
   - `u1`'s "`limen ticket check` and land read these" stands above the fault test;
   - `u4`'s "a finished job's wake is claimed before it is injected, so two listeners on one session inject it once"
     stands above the first claim test, and its claim-age sentence is now the doc comment of the helper `job`;
   - `u7`'s "every spawn names and bounds its job here" stands above its two tests, one half each;
   - `u10`'s reason (an index refresh races the worker's commit) stands above its test.

## Proof

Run from the repository root on the working tree. Per D-161 (a), the main session runs the full gate.

| Command | Exit | Result |
| --- | --- | --- |
| `node --test --test-name-pattern='T-29\|placement rule\|number scan\|identifier scan' test/structure.test.ts` (the six new tests, after the change) | 0 | 6 tests, 6 pass |
| `node --test test/structure.test.ts test/boundary.test.ts test/limit-registry.test.ts` (AC-1) | 0 | 150 tests, 150 pass |
| `node --test test/spec/tickets.test.ts test/job/wake-delivery.test.ts test/runtime/stream.test.ts test/runtime/stalled-tool.test.ts test/picture/frontmatter.test.ts test/picture/markdown.test.ts test/job/job.test.ts test/project/git.test.ts test/picture/activity.test.ts` (AC-2) | 0 | 67 tests, 67 pass |
| `git ls-files --error-unmatch 'test/u[0-9]*-*.test.ts'` (AC-3) | 1 | no such file |
| `git grep -q -E 'u(1\|4\|5\|6\|7\|10\|11)-[a-z-]+[.]test' -- src/limit-registry.ts src/picture/markdown.ts` (AC-4) | 1 | no match |
| `npx tsc --noEmit` (AC-5) | 0 | no output |
| `npx biome check --error-on-warnings` over the 12 files of AC-6 plus `test/runtime/stalled-tool.test.ts` | 0 | 13 files, no fixes |
| `node --test test/registry.test.ts` (T-28's scans read every test name) | 0 | 36 tests, 36 pass |
| `node adrian-rebuild/tools/check.mjs` | 0 | `0 errors` |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files, no fixes |

AC-7 (judgment):
- A script parsed every `test(…)` statement of the seven old files (copies kept outside the repository) with
  TypeScript and searched for its exact text in the target files. It found 20 of the 21 tests byte for byte.
- The 21st, "a coordinator's workers and a group's teams nest as one tree with their states counted", differs only in
  the comment that Change 2 orders ("team's coordinator" → "team job"). A `diff` against the old body, with that one
  substitution applied, is empty.
- Each of the 11 files of Change 4 opens with one comment line, followed by an `import`.

## Failing before the change

The scans were written first. Before any file moved:

```
node --test --test-name-pattern='T-29|placement rule|number scan|identifier scan' test/structure.test.ts
exit 1 · tests 6 · pass 4 · fail 2
✖ T-29: every test file sits at its subject, except the listed ones
  + 'test/u1-ticket-diagnostics.test.ts', + 'test/u10-git-status.test.ts', + 'test/u11-live-activity.test.ts',
  + 'test/u4-wake-claims.test.ts', + 'test/u5-engine-stream.test.ts', + 'test/u6-frontmatter.test.ts',
  + 'test/u7-job-ids.test.ts'   (actual has them; UNPLACED does not)
✖ T-29: no test file is named s<N>- or u<N>-, except the listed ones
  + the same seven u files      (actual has them; NUMBERED does not)
```

Some tests passed before the change by design:
- The identifier ratchet passes at `9abe50c6`, since `MANY_IDENTIFIERS` lists today's names and no name changes here.
- The three fixture tests passed as well.

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-083.fails
test/structure.test.ts` (2026-12-14) → exit 0: the changed test file at `HEAD` `9abe50c6` → 90 tests, 88 pass, 2 fail:
"T-29: every test file sits at its subject, except the listed ones" and "T-29: no test file is named s<N>- or u<N>-,
except the listed ones". The moved tests pass at `HEAD` by design (their names and bodies are unchanged), so they are
not named. The main session's gate, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-083.gate`
→ exit 0 (4201/4201, tools 872/872).

## Deviations from the ticket

1. **One `NOW` in `test/picture/activity.test.ts`.** `u11` and the target file each declared a module constant `NOW`,
   with different dates. The merged file keeps the target's (`2026-12-05T10:00:00.000Z`) and drops `u11`'s
   (`2026-10-08T12:00:00Z`). Every moved test uses `NOW` only as the reference of relative times (`NOW - QUIET_MS`,
   `NOW - 60_000`, …), and `jobActivity` reads only differences from `now`. The test bodies are unchanged, and the
   five moved tests pass (AC-2). This is the case that `## Risk` names.
2. **Commit SHAs of `u4`.** Its opening cited "(F042, 7e43d23)" and "(a14640f)". These now stand as
   `// regression: 7e43d23` above the live-claim test and `// regression: a14640f` above the blocked-claim test, the
   one form that T-29 (4) and T-30 (3) allow (as `u10`'s `43c01cf`). F042, an author ticket that resolves in no index,
   is dropped.
3. **Pointers dropped from the old openings** (none of them says why a test exists):
   - `u5`'s "The engine's launch argv … is test/runtime/engine.test.ts's";
   - `u7`'s "The resolver of job references is test/job/reference.test.ts";
   - `stalled-tool`'s "(A-059, M-09); no clock runs". A-059 and M-09 already stand above their tests.

   `git.test.ts`'s R-065, R-187 and R-208 already stand above their tests. Its R-037 stays in the new opening line.
4. **The identifier count counts distinct identifiers.** "UNTYPED: … exits 1 with code UNTYPED" holds one identifier
   twice, and that counts as one. Counting each occurrence would add two names to the list: that one, and a `decide`
   name that holds D-001 twice.
5. **The number scan covers every file of `test/`**, helpers included, not only `*.test.ts`. No helper is named that
   way today.

## Open points

1. `resolvesIn` (`test/structure.test.ts`) and `resolves` (`test/templates.test.ts`, T-30) each read the three index
   files. To R-084's notes (review round 1 note 2, D-092): its comment scan resolves identifiers too. Their rules overlap: `resolvesIn` adds R-NNN by its plan row, and `resolves` adds G1.N and AU-NNN. T-25 (2)
   would move the shared rule to one module once a second module needs it. `test/templates.test.ts` is outside this
   ticket's files (and editing it would bind its opening line, D-270 (2) (a)), so the two stay apart here.
2. A registry group is read as the first word of a two-word command: `ticket`, `spec`, `handoff`, `seat`, `github`,
   `group`, `picture`, `workspace` and `research`. The help objects `job`, `owner` and `project` are not command words,
   so `test/cli/job.test.ts` would not be placed.
3. The temporary-folder prefixes `u1-` (in `u1`'s T-21 test body and its helper), `u4-` (helper) and `limen-u10-` (test
   body) still name the old files. The bodies must stay unchanged, so the helpers were left alike.

No change of this ticket is unmeasured: every acceptance criterion is a command run above.
