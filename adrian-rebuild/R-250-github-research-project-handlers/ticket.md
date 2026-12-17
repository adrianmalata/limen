<!-- PL: Ticket R-250 (etap 9, część R-082 wydzielona z R-238 przez D-275): GitHub, research i moduły projektu nazywają
swoje błędy i czytają dane przez walidatory. Każdy handler bez rzutu w `src/integrations/` poza Herdrem, w `src/research/`
i w `src/project/` poza plikami R-238 (30 przy `88d88f0d`) dostaje formę z R-236. Bierze uwagi R-228 (narzędzia doktora
GitHub i cztery pomocniki brakującej ścieżki w jeden) i R-229 (`readVisibility` przez walidator kształtu). Stan: napisany 16.12 przy
`92767a73`, `ready`. -->

# R-250 GitHub, research and the project modules name their failures and parse through validators
Vision: V-3

## Problem

- T-01 (`taste.md`, with D-269 (2)'s dated form): the scan counts "every catch clause and every rejection handler
  (`.catch(h)`, `.then(_, h)`) that can end without a throw, outside `bestEffort` and outside an explicit absence
  check". T-27 (2): data from outside becomes a typed value only in `src/boundary.ts`. T-25 (1): one definition for one
  thing. T-12: Limen declares the system tools it runs.
- D-269, quoted from `plan.md`: (3) "Each part lowers the baselines of the sites it removes; R-082 asserts zero"; (5)
  open points 7 (the session names the codes), 10 (`docs/commands.md` in the commit) and 11 (`outcome.md` lists the
  failures that no longer pass silently).
- D-275 (1): "R-250 (M, `delegated`, `night`) every site of `src/integrations/` but `herdr.ts`, of `src/research/` and
  of `src/project/` but R-238's files"; (2) "R-228's (the doctor's tools and the four missing-path helpers) and
  R-229's (`readVisibility`) to R-250".
- The notes this ticket takes (moved from R-238 by D-275 (2)):
  - R-228 `review.md` → Round 1, notes 4 and 5 (D-092; T-12, T-25 (1)): "the GitHub doctor runs `getfacl`, `stat` and
    `test -r` (`canRead`, `src/integrations/github-doctor.ts`) as system tools `src/platform/requirements.ts` does not
    declare; and four per-file helpers read a missing path as none (`present` of `src/platform/root-owned.ts`,
    `unlessMissing` of `seat/github-setup.ts`, `whenAbsent` of `src/job/migration.ts`, `whenPresent` of the doctor).
    R-238 declares the doctor's tools or runs them through the runner, and folds the four helpers into one, with a scan."
  - R-229 `review.md` → Round 1, note 4 (D-092; T-27 (2)): "the GitHub poller reads the repository answer through the
    identity validator `anyAnswer` (`src/integrations/github-poller.ts`), so `readVisibility`
    (`src/integrations/github-outbound.ts`) narrows an `unknown`; R-238 gives the answer a shape validator."
- R-236's forms for a handler (R-237 Change 5): "(a) a rethrow, (b) an explicit condition …, or (c) a side channel
  through `bestEffort` with a sink of R-234 Decision 1".
- At `88d88f0d`, `THROWLESS_HANDLERS`: `src/integrations/github-doctor.ts` 5, `github-poller.ts` 5,
  `coordinator-refusals.ts` 2, `github-outbound.ts` 1; `src/project/project-wake.ts` 4, `owner-view.ts` 2,
  `main-move.ts` 1, `model-prices.ts` 1, `provider-usage.ts` 1; `src/research/engine-run.ts` 5, `fetch.ts` 2,
  `requests.ts` 1 (30). No `throw new Error(`, `JSON.parse` or cast of these files is counted.
  `src/project/main-move.ts` has no test file of its own.

## Change

1. **Handlers.** Each counted handler of these files takes one of R-236's forms; `outcome.md` gives each its form and
   reason and names every failure that no longer passes silently.
2. **The doctor's tools (R-228's note).** `getfacl`, `stat` and `test -r` are declared in
   `src/platform/requirements.ts`, or the doctor runs them through the runner that checks declared tools.
3. **One missing-path helper (R-228's note).** `present`, `unlessMissing`, `whenAbsent` and `whenPresent` fold into one
   function of one module (T-25 (1)), and a scan of `test/structure.test.ts` holds that no other per-file helper reads
   a missing path as none.
4. **The repository answer (R-229's note).** The poller reads it through a shape validator of `src/boundary.ts`, so
   `readVisibility` reads a typed value.
5. **Codes and ratchets.** A new code gets its class by T-02, its `CODE:` test and its line in `docs/commands.md`;
   `THROWLESS_HANDLERS` loses these files' entries; no baseline rises.
6. **Tests**, each failing at the commit this ticket starts from, for every changed mechanism.

## Out of scope

- The sites of Herdr and of R-238's project files (R-238), of `seat/` (R-249) and of the runtime, the job modules and
  the hooks (R-251).

## Acceptance

- AC-1: `node --test test/structure.test.ts test/registry.test.ts` → exit 0.
- AC-2: `node --test test/integrations/github-doctor.test.ts test/integrations/github-poller.test.ts test/integrations/coordinator-refusals.test.ts test/integrations/github-outbound.test.ts` → exit 0.
- AC-3: `node --test test/project/project-wake.test.ts test/project/owner-view.test.ts test/project/model-prices.test.ts test/project/provider-usage.test.ts test/research/engine-run.test.ts test/research/fetch.test.ts test/research/requests.test.ts` → exit 0.
- AC-4: `node --test test/platform/requirements.test.ts test/platform/root-owned.test.ts test/seat/github-setup.test.ts test/job/migration.test.ts` → exit 0.
- AC-5: `npx tsc --noEmit` → exit 0.
- AC-6: `npx biome check --error-on-warnings src seat test` → exit 0.
- AC-7 (judgment): each handler's form and reason in `outcome.md` follows R-236's forms; the one missing-path helper
  keeps each caller's meaning; no failure of these modules ends as `INTERNAL` where its cause is the environment's.

## Migration

None: no on-disk format changes.

## Risk

- A GitHub or research read that went on past a failure now stops on it; `outcome.md` names each such read.

## Rollback

`git revert $(git log --format=%H --grep='^R-250:' adrian-rebuild --)`.

## Decisions

1. (2026-12-17, the main session, review round 1, `review.md`) The findings to fix in round 2: (1) a failure of
   reading the body of GitHub's answer (`await response.text()` in `api` and wherever else the poller reads a body,
   `src/integrations/github-poller.ts`) is the network's: it becomes the same typed `networkFailure` that `answer`
   gives a failed request, so `readVisibility` reads it as an unknown visibility as before, and `outcome.md` →
   Deviation 5 says what reaches its pass-through; a test has a loopback answer stall or end after its headers and
   fails before the fix; (2) `checkRead` (`src/integrations/github-doctor.ts`) takes only a system error (one with a
   `syscall`, or a code that is no Node `ERR_` code) and Limen's error for the environment's; Node's coded defects end
   the doctor as INTERNAL, with a test; (3) `copyCommit` (`src/project/owner-view.ts`) reads the copy's link once,
   so a link replaced between two reads cannot throw where the old code did not. Each fix of a mechanism has a test
   that fails before it, in the working tree. `outcome.md` → Tests written first notes that the visibility test also
   fails on the mechanism (review note 6).
