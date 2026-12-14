<!-- PL: Wynik R-224 (14.12, zrobiony): `limen show` joba z markerem `landed` pokazuje jako diff zmianę,
którą wylądował, czyli `git diff --stat <from> <sha>` w tym samym repozytorium co dotąd, a marker bez `from` albo diff,
którego git nie poda (commit, którego repozytorium już nie ma), daje jedną linię `landed in <sha 12> at <at>`, nigdy
słowa gita. Job bez markera zachowuje żywy diffstat gałęzi. Trzy nowe testy w `test/cli/show.test.ts` padały przed
zmianą z błędem A-117 (`fatal: ambiguous argument`), czwarty pilnuje żywego diffu; bramka 4196/4196 i narzędzia 872/872, recenzja PASS w rundzie 1. -->

# R-224 outcome

## What was done

1. **The landed diff** (Change 1, `src/job/listing.ts`): `branchDiffstat` became `jobDiffstat`. A job with no `landed`
   marker keeps the live diffstat of its branch (`liveDiffstat`, unchanged) in the same repository as before: the
   project's own, or the workspace repository that `record.repo` names (`workspaceRepository`). A job with a `landed`
   marker shows the change it landed:
   - with `from`: `git diff --stat <from> <sha>` in that same repository;
   - with no `from`: one line, `landed in <sha, 12 characters> at <at>`, which names no branch and runs no git;
   - when git cannot give that diff (for example a `sha` that the repository no longer holds): the same one line,
     never git's words.
   The repository is resolved only when a diff is run, so a marker with no `from` needs no repository. The doc comment
   gives the reason (A-117, z. 12). The value reaches both views as before: the compact `diff:` block
   (`src/job/job.ts`) and the shown job's `diffstat` field (`shownEvidence`).
2. **The diff between two commits** (`src/project/git.ts`): a new `commitDiffstat(cwd, from, to)` runs `git diff
   --stat <from> <to> --` through the module's private `git` runner and returns the trimmed output, or `undefined` on a
   non-zero exit. The caller replaces `undefined` with the one line. The record's validator (`landedOf`,
   `src/job/record.ts`) accepts only a full commit SHA for `sha` and `from`, so neither value can be read as an
   option. The trailing `--` makes git read both as revisions, never as paths.
3. **Tests** (Change 2, `test/cli/show.test.ts`, written first). Each test writes a record with `finished`, runs the
   real `limen show` through a pipe, and reads the `diff:` block (`diffBlock`). The helper `commitOnNewBranch` commits
   a file on a new branch of the plant's checkout and returns to `main`.
   - (a) "the detail of a landed job whose branch was deleted shows the diffstat of its marker's from to its landed
     commit": a `--no-ff` merge of `limen/demo`, after which the branch is deleted. The marker is `{ sha: merge, from:
     main before it }` with `land.closed` and `land.cleaned`, as at the seat. The test expects `landed.txt | 1 +` and
     `1 file changed, 1 insertion(+)`, and no `fatal` or `unavailable`.
   - (b) "the detail of a landed job whose marker holds no from shows one line with its landed commit and time".
   - (d) an extra test of Change 1's failure clause: "the detail of a landed job whose landed commit the repository
     does not hold shows one line with that commit". Its `from` is held and its `sha` is not.
   - (c) "the detail of a job with no landed marker whose branch exists shows the live diffstat of its branch".
   The file's header comment now names the diff of a landed job (R-224).

## Proof

Run from the repository root on the working tree. Per D-161 (a), the main session runs the full gate.

| Command | Exit | Result |
| --- | --- | --- |
| `node --test --test-name-pattern='landed job\|no landed marker' test/cli/show.test.ts` (the four new tests, after the change) | 0 | 4 tests, 4 pass |
| `node --test test/cli/show.test.ts` (AC-1) | 0 | 33 tests, 33 pass |
| `npx tsc --noEmit` (AC-2) | 0 | no output |
| `npx biome check --error-on-warnings src/job/listing.ts test/cli/show.test.ts src/project/git.ts` (AC-3, plus `git.ts`) | 0 | 3 files, no fixes |
| `node --test test/structure.test.ts test/references.test.ts test/project/git.test.ts` (the tree's scans and the git module) | 0 | 103 tests, 103 pass |
| `node adrian-rebuild/tools/check.mjs` | 0 | `0 errors` |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | no fixes |

AC-4 (judgment): a landed job now takes one of two paths, and neither prints git's stderr. With `from`,
`commitDiffstat` returns `undefined` on any non-zero exit, and the caller shows the one line. With no `from`, the line
is built from the record alone. `liveDiffstat` and its `(unavailable: …)` text are left only for jobs with no `landed`
marker (`## Out of scope`). The remaining cases are under `## Open points`.

## Failing before the change

The tests were written first. Before any change to `src/`:

```
node --test --test-name-pattern='landed job|no landed marker' test/cli/show.test.ts
exit 1 · tests 4 · pass 1 · fail 3
```

(a), (b) and (d) each failed with A-117's symptom as the diff block:

```
actual:   [ 0, [ "  (unavailable: fatal: ambiguous argument 'HEAD...limen/demo': unknown revision or path not in the working tree.",
                 "  Use '--' to separate paths from revisions, like this:",
                 "  'git <command> [<revision>...] -- [<file>...]')" ], true ]
expected: [ 0, [ '  landed.txt | 1 +', '   1 file changed, 1 insertion(+)' ], false ]                 (a)
expected: [ 0, [ '  landed in 67cffcef6736 at 2026-11-22T10:30:00.000Z' ], false ]                   (b)
expected: [ 0, [ '  landed in 0123456789ab at 2026-11-22T10:30:00.000Z' ], false ]                   (d)
```

(c) passed. It guards "a job with no `landed` marker keeps the live diffstat", so it passes before the change by design.

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-224.fails`
(2026-12-14) → exit 0: the changed test file at `HEAD` `26464271` (`test/cli/show.test.ts`) → 33 tests, 30 pass, 3
fail: "the detail of a landed job whose branch was deleted shows the diffstat of its marker's from to its landed
commit", "… whose landed commit the repository does not hold shows one line with that commit" and "… whose marker holds
no from shows one line with its landed commit and time"; the guard of a job with no marker passes before the change,
as it should. The main session's gate, `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-224.gate` → exit 0 (4196/4196, tools 872/872).

## Deviations from the ticket

1. **A file beyond `## Change`.** `src/project/git.ts` gets `commitDiffstat`. Change 1 runs `git diff --stat <from>
   <sha>`, and git runs through the git module's private runner. Calling it there from `src/job/listing.ts` would need
   a second process start of git outside that module, or `gitText` with a `catch` around it. That `catch` would add to
   T-01's catch-all baseline in `test/structure.test.ts`, and it would let git's words through on an environment
   failure. `liveDiffstat` is unchanged (`## Out of scope`).
2. **One extra test, (d).** Change 2 lists (a)–(c). (d) tests Change 1's clause that a git failure of the diff gives the
   one line. It fails before the change with the same symptom.

Not touched (`## Out of scope`): `liveDiffstat` for unlanded jobs, abandoned jobs, `limen land`'s own diff reads, the
land's steps, and the prune.

## Open points

1. **A land that moved nothing.** When the target already held the tip, land writes `from` equal to `sha`
   (`mergeStep`, `src/job/landing.ts`). The diff is then empty, so `limen show` prints no `diff:` block, the same as a
   live diff with no change. The ticket does not cover this case. The one line would also fit here.
2. **A `limen ticket done` marker.** Its `at` holds only the day (`dayOnlyTime`), so the line reads `at
   <day>T00:00:00.000Z`. Following the ticket, the line prints `<at>` as recorded. The record's `isDayOnly` could
   shorten it to the day.
3. **A workspace repository that is gone or broken.** For a landed job with `from` whose `record.repo` no longer
   resolves, `workspaceRepository` refuses. A repository that git cannot read throws `GIT_FAILED` from `rev-parse`.
   Either way the job shows as `INVALID` with that message. This was already so for every job, and the ticket keeps
   "the same repository `branchDiffstat` uses". A `GIT_FAILED` message carries git's stderr, but it reports an
   environment failure (T-02 class 4), not a diff.

## Unmeasured

- `unmeasured`: `limen show` of scratch's real landed F012 job on the seat, the A-117 case. Test (a) reproduces it on
  the plant: a land's `cleaned` step deleted the branch, and the marker holds `from` and `sha`. No `## Measurement`
  ID covers this view (none of M-01–M-15), and `## Deployment` has no step for R-224.
