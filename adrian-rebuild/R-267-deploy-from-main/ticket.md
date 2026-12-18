<!-- PL: Ticket R-267 (etap 9, z D-282 (3)): skrypt wdrożenia `seat/deploy.ts` pobiera i sprawdza gałąź `main` zamiast
`adrian-rebuild`, bo po przebudowie praca idzie na nowych gałęziach, a `main` przechodzi przy zamknięciu na `a1.0.0`. Test
fikstury pokazuje, że commit spoza `main` (także z `adrian-rebuild`) jest odrzucany z NOT_ON_BRANCH. Sam `a1.0.0` wdraża
jeszcze skrypt `a0.8.0` z `adrian-rebuild` (krok 9.4 w `## Deployment`). Stan: napisany 18.12 przy `6a45e200`, `ready (D-282)`. -->

# R-267 `seat/deploy.ts` deploys commits of `main` after the rebuild
Vision: V-9

## Problem

- D-282 (3) (Adrian, 2026-12-18, to Q-189: "adrian-rebuild zostało zrobione tylko na potrzeby przebudowy do wersji
  a1.0.0. Wszystko co później będzie robione na nowych branchach"): "at the closing gate, after `a1.0.0`, `main`
  fast-forwards to it, done by the session after Adrian's explicit yes at that gate, with a one-time exception of the
  `pre-push` hook in a `Tools:` commit with its test; and `seat/deploy.ts` deploys commits of `main` (today
  `BRANCH = "adrian-rebuild"` refuses any other commit with `NOT_ON_BRANCH`, so no other branch's work could be
  deployed): a new ticket R-267 (stage 9, S, `delegated`, `night`; `a1.0.0` itself is deployed by `a0.8.0`'s script
  from `adrian-rebuild`, the next release by `a1.0.0`'s from `main`, its seat step written with its `ticket.md`)".
- The code at `fadc3153`: `seat/deploy.ts:30` `const BRANCH = "adrian-rebuild";`, `:31` `UPSTREAM = origin/${BRANCH}`;
  `fetchBranch` (`:305-315`) runs `git fetch origin ${BRANCH}`; `requireOnBranch` (`:317-329`) refuses with
  `NOT_ON_BRANCH` a commit that `git merge-base --is-ancestor <sha> origin/adrian-rebuild` does not find, with
  "deploy a commit of adrian-rebuild: the full SHA from the stage's gate summary"; the header comment (`:2`) says
  "one commit of `adrian-rebuild`".
- The tests: `test/seat/deploy.test.ts` builds origin with the branches `adrian-rebuild` and `side` (`:68-84`),
  reads `origin/adrian-rebuild` in `fetched` (`:149`), and its test "NOT_ON_BRANCH: a commit of another branch of
  origin is refused, naming the branch, and HEAD and the tags stay" (`:268`) asserts `origin/adrian-rebuild` in the
  refusal (`:276`, `:283`).
- The seat's release is a full clone (`docs/seat/agent-setup.md:109`, `git clone $LIMEN_REPO /opt/limen`), so
  `git fetch origin main` updates `origin/main` through the clone's default refspec, as it does for
  `adrian-rebuild` today.
- `docs/seat/agent-setup.md:279` says the script "checks that the commit is on `origin/adrian-rebuild`"; D-278 (2)
  has each part change the doc sentences its own change makes false.

## Change

1. `seat/deploy.ts`: `BRANCH` is `main`; the fetch, the ancestor check and the refusal read `origin/main`; the
   refusal asks for a commit of `main` and the full SHA of the release to deploy, and its message keeps the reason
   `--is-ancestor` gives; the header comment says `main`.
2. `test/seat/deploy.test.ts`: the fixture's origin has `main` as the branch a deployment takes and keeps a second
   branch, named `adrian-rebuild`, holding a commit `main` does not hold; `fetched` reads `origin/main`; the
   NOT_ON_BRANCH test refuses that commit of `adrian-rebuild` and asserts `origin/main` in the refusal. The rewritten
   test fails at the start commit.
3. `docs/seat/agent-setup.md:279`: `origin/main` instead of `origin/adrian-rebuild`.
4. `plan.md` → `## Deployment` → After stage 9 gets step 9.4 with this ticket (written by the main session with
   this `ticket.md`, D-282 (3)).

## Out of scope

- The fast-forward of `main` to `a1.0.0` and the `pre-push` hook's one-time exception: the closing gate's `Tools:`
  commit, after Adrian's yes (D-282 (3)).
- The docs that name the branch to clone (`docs/setup.md`, `README.md`): R-263 and R-081 (D-282 (3), "the docs name
  `main` as the branch to clone").
- `adrian-rebuild/tools/` (the rebuild's own tools, such as `seat-check.mjs`).

## Acceptance

- AC-1: `node --test test/seat/deploy.test.ts` → exit 0.
- AC-2: `git grep -n -F 'const BRANCH = "main";' -- seat/deploy.ts` → exit 0.
- AC-3: `git grep -n -F 'origin/adrian-rebuild' -- docs seat test/seat` → exit 1 (no match).
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings seat test/seat` → exit 0.
- AC-6 (judgment): the NOT_ON_BRANCH test refuses a commit that only `adrian-rebuild` holds, fails at the start
  commit (the implementer's in-tree run or the main session's `fails-before.mjs`), and every other test of the file
  deploys a commit of `main`.

## Migration

None in a project. On the seat: `a1.0.0` is deployed by the script of the release then installed (`a0.8.0`), which
takes commits of `adrian-rebuild`; from then on `deploy.ts` takes commits of `main` (step 9.4).

## Risk

- A tag holding this change and deployed before `main` holds it is refused by its own script at the next deployment:
  only `a1.0.0` holds it before the closing gate, and `a0.8.0`'s script deploys it (step 9.4). If the closing gate
  does not fast-forward `main`, a later deployment refuses with NOT_ON_BRANCH until it does; the rollback is this
  ticket's revert.

## Rollback

`git revert $(git log --format=%H --grep='^R-267:' adrian-rebuild --)`.

## Decisions
