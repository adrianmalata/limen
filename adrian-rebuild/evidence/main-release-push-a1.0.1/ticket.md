<!-- PL: Specyfikacja zmiany `Tools:` hooka pre-push według D-290 po tagu a1.0.1: jednorazowy wyjątek `main` przechodzi
z pełnego SHA a1.0.0 na pełny SHA a1.0.1, więc hook przepuszcza push `refs/heads/main` wyłącznie na a1.0.1 i wyłącznie
jako fast-forward (z a1.0.0), a ponowny push a1.0.0, każdy inny SHA, usunięcie i tag nadal odrzuca. Test bierze SHA
z hooka i obiekty prawdziwego repozytorium, bez sieci. Stan: zrobione, recenzja w `review.md`. -->

# The pre-push hook lets main move once more, by fast-forward, from a1.0.0 to a1.0.1 (D-290)

## Problem

- D-290 (Adrian, 2026-12-20, to Q-196 (c)): "then the PATCH close: the gate at the closing commit, the local tag
  `a1.0.1`, a `Tools:` change of the `pre-push` hook's release SHA to `a1.0.1`'s with its test and review, and the push
  of `main` by fast-forward from `a1.0.0` to `a1.0.1` (D-286 (1)'s form)".
- At `658fa45a`, `adrian-rebuild/tools/pre-push` holds `release_sha=617b2a0d4cb1b130e5a2eacb50f7004b88802be1`
  (`a1.0.0`), so `git push origin 658fa45a85fb16a74aa7fad30e74f36bf5b5bae2:refs/heads/main` is refused: "only
  617b2a0d… (a1.0.0) may be pushed to it".
- GitHub's `main` is `617b2a0d4cb1b130e5a2eacb50f7004b88802be1` (`a1.0.0`, D-286 (1)), an ancestor of `a1.0.1`
  (`658fa45a85fb16a74aa7fad30e74f36bf5b5bae2`, `Stage 9: close (a1.0.1)`); the seat's `seat/deploy.ts` deploys only
  commits of `origin/main` (R-267), so the deployment of `a1.0.1` and a rollback by 0.7 from it need `main` at `a1.0.1`.
- The run of the check on GitHub's runner for R-273's commit `dd1645f6` ended `success` (`50653915682`), as D-290 and
  D-291 ask before `main` moves; the closing gate at `dd1645f6` is green (`evidence/gate-time-a1.0.1.md`).

## Change

1. `adrian-rebuild/tools/pre-push`: `release_sha` becomes `658fa45a85fb16a74aa7fad30e74f36bf5b5bae2` (`git rev-parse 'a1.0.1^{commit}'`), and the
   refusal and the comments name `a1.0.1`; no other rule changes. The Polish summary names the exception's new SHA.
2. `adrian-rebuild/tools/test-pre-push.sh`: two new cases with the previous release, `a1.0.0`, written in the test as
   its full SHA (a fresh clone has no local tags): `main` from `a1.0.0` to the release by fast-forward → exit 0, the
   move D-290 makes; `main` to `a1.0.0` again → exit ≠ 0, so the exception moves on rather than widens. The tag case
   names `a1.0.1`. The Polish summary names the change.

## Out of scope

- The push itself (`git push origin 658fa45a85fb16a74aa7fad30e74f36bf5b5bae2:refs/heads/main`), the main session's after this commit, judged by the
  auto-mode check (`## Commands`).
- The hook's rule for branches other than `adrian-rebuild`, Adrian's to decide with the work after the rebuild (`## State`
  → Next).

## Acceptance

- AC-1: `sh adrian-rebuild/tools/test-pre-push.sh` → exit 0, every line `ok`.
- AC-2: `git rev-parse 'a1.0.1^{commit}'` equals the hook's `release_sha` (`sed -n 's/^release_sha=//p'
  adrian-rebuild/tools/pre-push`).
- AC-3: `sh adrian-rebuild/tools/install-hooks.sh` → exit 0, then `sh adrian-rebuild/tools/test-pre-push.sh
  "$(git rev-parse --path-format=absolute --git-path hooks/pre-push)"` → exit 0.
- AC-4 (judgment): the two new cases failed before the change of `pre-push` (`outcome.md`); only the value of
  `release_sha` and the texts naming it change in the hook; the fast-forward, deletion and well-formedness checks
  apply to `main` as before; the test needs no network.

## Migration

None: a tool of the rebuild.

## Risk

- A wrong SHA in the hook refuses the push of `main` (AC-2 catches it before the push); it cannot let another commit
  through, since the comparison is exact.

## Rollback

`git revert` of this `Tools:` commit; `sh adrian-rebuild/tools/install-hooks.sh`.

## Decisions
