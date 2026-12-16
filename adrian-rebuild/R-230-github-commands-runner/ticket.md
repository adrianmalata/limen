<!-- PL: Ticket R-230 (etap 9, część R-082 według D-269): polecenia `github connect`, `deliver`, `disconnect` i
`resolve` przechodzą przez wspólny runner T-38 (najpierw `validate`, który tylko czyta i odmawia z typem, potem
`apply`, który pod blokadą sprawdza ponownie fakty i zapisuje), a piętnaście gołych `throw new Error` modułu GitHuba
(roszczenia, koordynator, doktor) dostaje kody. Sześć kodów GitHuba bez testu `CODE:` dostaje testy porównujące
migawkę, a lista `OUTSIDE_RUNNER` staje się pusta. Stan: napisany 16.12 przy `136d21e6`; zamknięty 16.12, PASS w rundzie 1. -->

# R-230 `github connect`, `deliver`, `disconnect` and `resolve` go through the runner, and the GitHub refusals are typed
Vision: V-1

## Problem

- T-38 (`taste.md`): "Every `change` command follows one shape. (1) A domain operation is `validate(): Plan | Refusal`,
  then `apply(plan)`; … a refusal (exit code 1) and a usage error (exit code 2) arise only in `validate`. (2) `apply`
  repeats the conditions under the shared lock (A-018) and writes by compare-and-swap (A-019); a state that changed
  since `validate` ends the command before the first write with exit code 3. … (4) The refusal tests of T-28 (1) use
  one shared state-snapshot function …: a refusal leaves the snapshot identical". T-01: one error type with class, code,
  message and next command. T-02: exit codes are failure classes (1 refusal, 2 usage, 3 transient, 4 environment).
- D-070 (2) and the note N1 of `## Tickets`: "R-082 (D-070): it brings the ratchet of T-38's shape to zero: every
  change command without `movedBy` follows `validate` then `apply`, and its refusals are typed."
- D-269, quoted from `plan.md`: (1) the R-082 inventory's R-225–R-239 "with its titles, scopes and dependencies, each
  also on R-240"; (3) "Each part lowers the baselines of the sites it removes; R-082 asserts zero"; (5) "The
  inventory's technical choices §4 1–9 stand as recommended"; open point 7: "the session names the codes, as earlier
  tickets did". The inventory's §4 item 8: "one domain operation per command in its existing module
  (`github-claims.ts`, `group-events.ts`, `steer-delivery.ts`, …) through `operationHandler`, refusals in
  `validate`, as R-092/R-103/R-206 did"; §6: "a refusal of each converted command leaves the snapshot identical; a
  race test gives exit 3".
- `evidence/inventories/R-082.md` §7, row R-230: "`src/commands/github.ts`, `github-claims.ts` (12),
  `github-coordinator.ts` (2), `github-doctor.ts:239`; `READ_REFUSALS`; the 7 GitHub codes' tests | N1 (4 commands)
  | R-228, R-229". Of the seven codes, `GITHUB_BINDING` went with R-229; R-229 `outcome.md` → Open points: "R-230:
  `github-coordinator.ts` `currentBinding` and `github-claims.ts` keep their `throw new Error` sites; their callers now
  also meet BAD_DATA from `readBinding` and `claimOf`."
- At `136d21e6`:
  - `test/structure.test.ts:239`: `OUTSIDE_RUNNER = ["github connect", "github deliver", "github disconnect",
    "github resolve"]`; `UNTYPED_THROWS = 31` (`:225`).
  - `src/commands/github.ts`: `githubConnectCommand` (`:16`), `githubDisconnectCommand` (`:20`),
    `githubDeliverCommand` (`:32`) and `githubResolveCommand` (`:60`) are plain functions; `github poll`, `review` and
    `work` are `operationHandler`s (`src/operation.ts`), `review` and `work` through `validateClaimJob`
    (`src/integrations/github-claims.ts:226`).
  - `src/integrations/github-claims.ts`, twelve `throw new Error(`: `recordNoJobAnswer` (`:79`, resolve) at `:87` (the
    claim id, the nonce and the answer, blank or over `GITHUB_ANSWER_MAX`, in one message), `:93` (not the exact
    registered root) and `:104` ("GitHub claim has a job or does not match binding"); its gate and answer are written
    under the jobs lock (`withLock(jobsLock(root), …)`), and a second resolve fails on the gate's `mkdir` (EEXIST);
    `handOffClaim` (`:138`, deliver) at `:146` (the claim id), `:149` (the nonce), `:153` (the root) and `:159` (the
    claim does not match the binding); `promptCoordinator` at `:509` (Herdr not available) and `:516` (Herdr's prompt
    failed, with Herdr's own words); `connectDoorbell` (`:572`) at `:576` (no `.limen/jobs`: "run limen init before
    github connect"), `:581` (a binding of another repository) and `:586` (not in the `limen-github` group).
    `disconnectDoorbell` (`:557`) reads the poll lock's holder in the poller's state first (`GITHUB_STATE` when this
    account cannot enter it), then removes the binding and waits while a live poll holds the lock.
  - `src/integrations/github-coordinator.ts:34` (`currentBinding`: no binding, or one of another repository than
    origin) and `:70` (`ensureRegisteredCoordinator`: not the exact registered root).
  - `src/integrations/github-doctor.ts:223`: `throw new Error(\`github doctor: ${failures} prerequisite… need repair\`)`
    after its checks.
  - The typed codes of the same conditions already exist: `validateClaimJob` gives `BAD_CLAIM` and `BAD_ROOT` (usage),
    `GITHUB_DISCONNECTED` and `GITHUB_CLAIM_MISMATCH` (refused) (`:237-257`), and `GITHUB_HANDOFF_GATE` for a gate a
    job or a no-job answer holds (`refuseHeldGate`); `github show` gives `BAD_ROOT` (`github-copy.ts:237`);
    `limen open` gives `HERDR_UNAVAILABLE` (refused) and `HERDR_FAILED` (environment) (`src/integrations/herdr.ts:329,
    494`); `NOT_A_PROJECT` (refused) is `src/project/git.ts:21`'s.
  - `test/registry.test.ts`: `WITHOUT_CODE_TEST` (`:685`) lists `BAD_CLAIM`, `BAD_ROOT`, `GITHUB_CLAIM_MISMATCH`,
    `GITHUB_DISCONNECTED`, `GITHUB_ORIGIN` and `GITHUB_PRIVILEGED`; `READ_REFUSALS` (`:811`) gives `github doctor` and
    `github ensure` the code `UNTYPED` ("untyped until R-082").
  - The poller runs `limen github deliver` and treats every class but `ok` alike; its receipt reads Herdr's words from
    the failure's stderr (`src/integrations/github-poller.ts:1130-1136`).
  - Tests: `test/cli/github.test.ts`, `test/integrations/github-claims.test.ts`, `test/integrations/github-doctor.test.ts`.

## Change

1. **The four commands on the runner.** `github connect`, `deliver`, `disconnect` and `resolve` become
   `operationHandler`s whose domain functions in `src/integrations/github-claims.ts` run `validate` then `apply`:
   - `connect`: `validate` makes every check of today (privilege, registered coordinator, `.limen/jobs`, origin, the
     previous binding, the group, root's pin) and holds the previous binding and the pin; `apply`, under the project's
     jobs lock (`jobsLock`, `src/job/reference.ts:87`), the lock `resolve` writes under, reads them again and makes the
     folders and the binding as today.
   - `disconnect`: `validate` reads the poll lock's holder in the poller's state, so a state this account cannot read
     fails with the binding kept, as today; `apply` removes the binding and waits while a live poll holds the lock. It
     holds no fact, so it names no lock (the removal is idempotent).
   - `deliver`: `validate` checks the claim id, the nonce, the root, the privilege, the doorbell's coordinator, the
     readable claim and its match with the binding, Herdr's presence and whether a job already answers the claim;
     `apply` prints that job, or prompts the pane. It holds no fact, as today's deliver reads none twice.
   - `resolve`: `validate` checks the arguments, the root, the privilege, the binding, the coordinator, the readable
     claim, its match, a job that carries the claim and an existing handoff gate, and holds the gate's absence;
     `apply`, under the jobs lock as today, reads it again and writes the gate and the answer, so a gate made in between
     ends in `STATE_CHANGED` (exit 3) with nothing written.
   `OUTSIDE_RUNNER` becomes empty.
2. **Typed refusals** (Decision 1 names the codes). Each of the fifteen `throw new Error(` sites of Problem becomes a
   typed error: `currentBinding` gives `GITHUB_DISCONNECTED`, and `validateClaimJob` reads the binding through it, so
   the condition has one site; the exact root gives `BAD_ROOT`; the claim id `BAD_CLAIM`; the nonce `BAD_NONCE`; the
   answer `BAD_ANSWER`, naming the limit; a claim of another repository `GITHUB_CLAIM_MISMATCH`; a claim a job carries
   or whose gate exists `GITHUB_HANDOFF_GATE`, naming the claim and the gate; Herdr's absence `HERDR_UNAVAILABLE`
   (in `validate`); a failed prompt `HERDR_FAILED`, whose message keeps Herdr's own words for the poller's receipt;
   connect's missing `.limen/jobs` `NOT_A_PROJECT` with `limen init` in `next`; a binding of another repository
   `GITHUB_BOUND` with `limen github disconnect` in `next`; an account outside the `limen-github` group
   `GITHUB_GROUP`; the doctor's failed checks `GITHUB_DOCTOR_FAILED`. Each refused or usage code joins its entry's
   `refuses` in `src/registry.ts` (and `github ensure`'s and `github doctor`'s), and `docs/commands.md` names each new
   code in its class's row, as R-229 did for `GITHUB_API`.
3. **`READ_REFUSALS`.** `github doctor` refuses with `GITHUB_DOCTOR_FAILED` and `github ensure` with
   `GITHUB_DISCONNECTED` on the test project; their reasons lose "untyped until R-082".
4. **Tests**, each failing at the commit this ticket starts from: a `CODE: …` test that runs the command and compares
   the shared snapshot before and after (T-38 (4)) for each of `BAD_CLAIM`, `BAD_ROOT`, `GITHUB_CLAIM_MISMATCH`,
   `GITHUB_DISCONNECTED`, `GITHUB_ORIGIN`, `GITHUB_PRIVILEGED` and every new code, on a command of this ticket where
   one can reach it (`GITHUB_DOCTOR_FAILED` on `github doctor`, which writes nothing); for `connect` and `resolve`, which
   hold facts, a test where a held fact changes between `validate` and `apply` and the command exits 3 with
   `STATE_CHANGED` and writes nothing; `deliver`'s failed prompt exits 4 with `HERDR_FAILED` and Herdr's words on
   stderr. The six codes leave `WITHOUT_CODE_TEST`; the test of a second `resolve` expects `GITHUB_HANDOFF_GATE`.
5. The ratchets fall by the sites removed (`UNTYPED_THROWS` by 15, `OUTSIDE_RUNNER` to none, `WITHOUT_CODE_TEST` by
   six, and any handler, cast or parse the conversion removes); none rises.

## Out of scope

- `github poll`, `review`, `work` and `show`, already on the runner or read commands, beyond the shared reading of the
  binding (Change 2); the doctor's catch clauses and the counted handlers of these files (R-238); the codes of other
  modules without a `CODE:` test and `WITHOUT_SNAPSHOT` (R-239); the success tests of `github doctor` and `github
  ensure` (R-247).
- What the four commands do once they pass: the binding's fields, the prompt's text, the answer's file and the poller.

## Acceptance

- AC-1: `node --test test/cli/github.test.ts test/integrations/github-claims.test.ts test/integrations/github-doctor.test.ts` → exit 0.
- AC-2: `node --test test/structure.test.ts test/registry.test.ts` → exit 0.
- AC-3: `git grep -n -e 'new Error(' -- src/integrations/github-claims.ts src/integrations/github-coordinator.ts src/integrations/github-doctor.ts src/commands/github.ts` → exit 1.
- AC-4: `git grep -n -e 'untyped until R-082' -- test/registry.test.ts` → exit 1.
- AC-5: `npx tsc --noEmit` → exit 0.
- AC-6: `npx biome check --error-on-warnings src test docs` → exit 0.
- AC-7 (judgment): every new test of Change 4 fails at the commit this ticket starts from (the main session's
  `fails-before.mjs` run in `outcome.md` → `## Fails before`); each command's `validate` writes nothing and each
  refusal leaves the snapshot identical; a passing command does what it did before; every new code stands in
  `outcome.md` with its class, its site and its `next`.

## Migration

None: no file, command, flag or name changes. Fifteen failures move from `UNTYPED` (exit 1) to their own codes; a
failed Herdr prompt of `deliver` and an account outside the group exit 4, and the doctor's failed checks exit 4, where
they exited 1; the poller reads only whether `deliver` ended `ok`.

## Risk

- `connect` now holds the jobs lock while it makes its folders and writes the binding; a spawn waits for it as it
  waits for `resolve`. Its checks before the lock run a child process (`getent`) and read root's pin.
- A change in the exit codes reaches whoever reads them: the doctor's 4 instead of 1 at the seat's prompt; `outcome.md`
  names every exit code that changes.

## Rollback

`git revert $(git log --format=%H --grep='^R-230:' adrian-rebuild --)`.

## Decisions

1. (2026-12-16, settled by `limen-rebuild-124` under D-183 and D-269 (5) open point 7, Adrian's to overturn) The codes:
   a condition that already has a code keeps it (`BAD_CLAIM`, `BAD_ROOT`, `GITHUB_DISCONNECTED`,
   `GITHUB_CLAIM_MISMATCH`, `GITHUB_HANDOFF_GATE`, `HERDR_UNAVAILABLE`, `HERDR_FAILED`, `NOT_A_PROJECT`), so one
   condition has one code across commands; new are `BAD_NONCE` and `BAD_ANSWER` (usage, exit 2: an argument's form,
   T-02 class 2, as `BAD_CLAIM`), `GITHUB_BOUND` (refused, exit 1: the project is bound to another repository, and
   `limen github disconnect` frees it), `GITHUB_GROUP` (environment, exit 4: the seat's setup leaves the account out of
   the group, which root's setup provisions, T-02 class 4 "permissions") and `GITHUB_DOCTOR_FAILED` (environment, exit
   4: the doctor's failed checks are the seat's permissions, files and services, T-02 class 4; each failed line names
   its repair, so `next` is null).
2. (2026-12-16, review round 1, note 1; settled by `limen-rebuild-124` under D-183) The `GITHUB_ORIGIN` and
   `GITHUB_PRIVILEGED` tests of Change 4 are coverage tests (T-28 (1)): both refusals were typed at `136d21e6` before
   any untyped site on the four commands, so they pass there; they take the two codes off `WITHOUT_CODE_TEST`, and
   Change 4's "each failing" holds for every other new test (`outcome.md` → `## Fails before`).
