<!-- PL: Ticket R-224 (etap 9, naprawa A-117 według D-268 (1)): `limen show` wylądowanego joba liczy diff gałęzi
`HEAD...<gałąź>`, więc po kroku `cleaned` landu, który usuwa gałąź, pokazuje jako diff błąd gita `fatal: ambiguous
argument`. Po zmianie job z markerem `landed` pokazuje zmianę, którą wylądował, z rekordu (`from`..`sha` scalenia),
a marker bez `from` daje jedną linię z commitem landu, nigdy błąd gita. Stan: napisany 14.12 przy `eaf63503`, do
pracy delegowanej. -->

# R-224 `limen show` of a landed job shows the change it landed after its branch is deleted
Vision: V-7

## Problem

- A-117 (`audit.md`, low), its Direction: "a landed job whose branch is gone shows the change it landed, from its
  record, or one line that says the branch was deleted after its land and names the landed commit, never git's error
  (R-224)."
- D-268 (1), quoted from `plan.md`: "A-117 (low) → R-224 (S): `limen show` of a landed job whose branch is gone shows
  the change it landed, from its record, never git's `fatal`."

Facts at `eaf63503`:
1. At a0.8.0's seat window (2026-12-13) `limen show` of scratch's landed F012 job printed `(unavailable: fatal:
   ambiguous argument 'HEAD...limen/…')` as its diff, since the land's `cleaned` step had deleted the job's branch.
2. `renderJobDirectory` (`src/job/listing.ts`) computes `diffstat` for every detailed job by `branchDiffstat` (lines
   210-213), which calls `liveDiffstat` (`src/project/git.ts` lines 1120-1123): `git diff --stat HEAD...<branch>` in
   the project's repository or the workspace repository `record.repo` names, and on any failure the text
   `(unavailable: <git's stderr>)`. The text reaches the compact view as a `diff:` block (`src/job/job.ts` lines
   254-255) and the shown job's `diffstat` field (`shownEvidence`, `src/job/listing.ts` line 534).
3. A landed job's record holds `landed: { sha, from?, at }` (`Landed`, `src/job/record.ts` line 526): `sha` the commit
   that holds its work on the target (the merge of `limen land`, or the closing commit of `limen ticket done`), `from`
   where the target was when `limen land` merged; a marker of `limen ticket done`, of the migration or of a land before
   R-055 has no `from`. Its land's steps are `land: { closed?, cleaned? }` (lines 542-553); the daily prune also
   deletes landed branches (`deleteLandedBranch`, `src/runtime/pruning.ts`).
4. Even before the branch is deleted, `HEAD...<branch>` of a merged branch is empty, so the live diffstat of a landed
   job shows nothing of what it landed.
5. `test/cli/show.test.ts` renders job folders through `renderJobDirectory` with records it writes.

Rules: z. 12 (a tool's output is actionable, never a raw fault), T-02 (failure classes, not raw errors), V-7.

## Change

1. `src/job/listing.ts`: for a job whose record holds `landed`, the diffstat is the change it landed, not the
   branch's live diff: with `from`, `git diff --stat <from> <sha>` in the same repository `branchDiffstat` uses; without
   `from`, one line `landed in <sha, 12 characters> at <at>`, which names no branch. A git failure of that diff (a
   commit the repository no longer holds) gives that same one line, never git's words. A job with no `landed` marker
   keeps the live diffstat as today.
2. Tests in `test/cli/show.test.ts`, written first and failing before the change: (a) a landed job whose branch was
   deleted, with `from` and `sha` commits in a test repository, shows the diffstat of `from`..`sha` and no `fatal`;
   (b) a landed job whose marker has no `from` shows the one line with the landed commit, and no `fatal`; (c) a
   job with no `landed` marker whose branch exists still shows its live diffstat.

## Out of scope

- `liveDiffstat` for unlanded jobs, abandoned jobs (their branch is kept, `src/job/abandoning.ts`) and `limen land`'s
  own diff reads.
- The land's steps and the prune, which keep deleting landed branches.

## Acceptance

- AC-1: `node --test test/cli/show.test.ts` → exit 0.
- AC-2: `npx tsc --noEmit` → exit 0.
- AC-3: `npx biome check --error-on-warnings src/job/listing.ts test/cli/show.test.ts` → exit 0.
- AC-4 (judgment): no path of `limen show` for a landed job prints git's stderr (z. 12).

## Migration

None: the records already hold `landed`; only the shown text changes.

## Risk

- A migrated marker whose `sha` the repository lost shows the one line, not a diff; nothing better can be shown.

## Rollback

`git revert $(git log --format=%H --grep='^R-224:' adrian-rebuild)`.

## Decisions
