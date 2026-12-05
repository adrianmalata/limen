<!-- PL: Specyfikacja naprawy narzędzia kontroli seata (`tools/seat-check.mjs`): kontrola 5.15 „the alerts reported the
scratch project's uncovered commit” szukała klucza `<projekt>/main/<sha>/<since>/blocked`, którego alerty nigdy nie
zapisują, więc w bloku `publish` na a0.5.3 dała fałszywy FAIL. Kształt ticket.md dla recenzji rebuild-reviewer (forma
D-105), bez numeru R-NNN, bo dotyczy narzędzi przebudowy. Stan: napisany 5.12 przez sesję główną `limen-rebuild-81`;
recenzja w review.md, wynik w outcome.md. -->

# The seat check reads the key the alerts record for an uncovered commit

## Problem

`plan.md` → `## Deployment` → After stage 5: "a false `FAIL` of the tool itself is a `Tools:` commit before that block
runs again". `state-log.md` → the seat entry of `limen-rebuild-80` (2026-12-05) records one in block `publish`: "The
`FAIL` 5.15 "the alerts reported the scratch project's uncovered commit" is false: the alerts' reported file holds the
key `1e80a4e33fb7.state/75d214eaf7093344e796cf7da1d69aa94b5df39a/2026-12-03T20:03:02.001Z/uncovered-commit`, the shape
`copyAlerts` builds (`<id>.state/<sha>/<since>/<event>`, `seat/alerts.ts`), while the check looks for
`<project>/main/<sha>/<since>/blocked`".

Facts at `ca145f72`:
1. `copyAlerts` (`seat/alerts.ts:448-472`) keys each alert of an owner channel's state file as
   `${basename(file)}/${found.at}/${event}`; for a held commit, `COPY_EVENTS` gives `event: "uncovered-commit"` and
   `at: \`${blocked.sha}/${blocked.since}\`` (`seat/alerts.ts:213-225`), the full SHA and its first time.
2. The state file of a project's copy is `copyLayout(root, folder).state`, `<folder>/<id>.state`
   (`src/project/published-copy.ts:79-82`); `seat-check.mjs` reads it as `layoutOf(project).state` (`:809`).
3. The check (`adrian-rebuild/tools/seat-check.mjs:2840-2850`) matches
   `^(?:<root>|<name>)/main/<sha12>[0-9a-f]{28}/[^/]+/blocked$`, a key no code writes.
4. The test's scratch story (`adrian-rebuild/tools/test-seat-check.mjs:896`) writes that same wrong key, so the tests
   passed with the check.

Rules: z. 1 (a check that fails for the tool's own reason is no evidence), D-196 (2) (a false `FAIL` is a `Tools:`
fix with its test and a review).

## Change

1. `adrian-rebuild/tools/test-seat-check.mjs`:
   - the scratch story records the key `copyAlerts` writes, `<basename of the copy's state file>/<held sha>/<since>/
     uncovered-commit`, so every test of block `publish` fails at `ca145f72` on check 5.15;
   - a case: the reported file holding only the old key `scratch/main/<held sha>/<since>/blocked` fails check 5.15.
2. `adrian-rebuild/tools/seat-check.mjs`: check 5.15 matches `^<basename of layoutOf(scratch).state>/<sha12>[0-9a-f]{28}/
   [^/]+/uncovered-commit$` for a held branch's sha12, and its failure names that shape with the real state file name.

## Out of scope

- `seat/alerts.ts`: the alerts' keys are right; a shared key builder exported from it is a product change.
- Every other check of block `publish`.

## Acceptance

- AC-1: `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0.
- AC-2: the same file over the tool of `ca145f72` with the new tests: check 5.15 fails in the scratch story's tests
  (recorded in `outcome.md` → Fails before).
- AC-3: `npx biome check --error-on-warnings adrian-rebuild/tools/seat-check.mjs adrian-rebuild/tools/test-seat-check.mjs`
  → exit 0.
- AC-4: `node adrian-rebuild/tools/check.mjs` → exit 0.

## Migration

None: the tool only reads. It reaches the seat with the next deployment (a0.6.0), where block `publish` runs again.

## Risk

- The check now depends on `copyLayout`'s state file name; a change of that name changes the key in `copyAlerts` too,
  since both read the same layout, and the scratch story's tests follow it through `copyLayout`.

## Rollback

`git revert` of the `Tools:` commit.
