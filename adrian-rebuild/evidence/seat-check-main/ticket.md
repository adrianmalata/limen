<!-- PL: Specyfikacja zmiany `Tools:` przed zamknięciem etapu 10: `seat-check.mjs` szuka wdrożonego wydania na
`origin/main` zamiast `origin/adrian-rebuild`, a test porównuje gałąź hooka pre-push z `tools/branches.mjs`. Oba punkty
z recenzji w `evidence/branch-a1.1.0/`. Stan: zrobione, recenzja w `review.md`. -->

# `seat-check.mjs` looks for the release on `main`, and the hook's branch is tested

## Problem

- From the review of `evidence/branch-a1.1.0/` (D-092): `seat-check.mjs`'s check 0.2 "HEAD is on origin/adrian-rebuild" of
  the block `deploy` fails for a1.1.0, whose commit only `main` and `limen-a1.1.0` hold, while `seat/deploy.ts` deploys
  commits of `main` since R-267; step 10.4 resumes the projects after that block.
- From the same review: `tools/pre-push` and `tools/branches.mjs` each hold the branch of the work, and nothing compares them.

## Change

1. `adrian-rebuild/tools/seat-check.mjs`: check 0.2 asks whether HEAD is on `origin/main`; its read-only list too.
2. `adrian-rebuild/tools/test-seat-check.mjs`: its fixture and the failing case follow.
3. `adrian-rebuild/tools/test-changes-entries.mjs`: a test that the hook's `allowed_ref` is `WORK_BRANCH`.

## Out of scope

- `githubMain` (D-295), which waits in the batch of D-297.

## Acceptance

- AC-1: `node --test adrian-rebuild/tools/test-seat-check.mjs adrian-rebuild/tools/test-changes-entries.mjs` → exit 0.
- AC-2: `git grep -n -F 'origin/adrian-rebuild' -- adrian-rebuild/tools` → exit 1 (no match).
- AC-3 (judgment): the changed case fails with the tool unchanged; the new test compares the two files' own values.

## Migration

None: a tool of the process, which each release brings with it.

## Risk

- After a return to a1.0.1 the seat runs that release's own `seat-check.mjs`, which asks for `origin/adrian-rebuild`, still
  there and still holding a1.0.1.

## Rollback

`git revert` of this `Tools:` commit.

## Decisions
