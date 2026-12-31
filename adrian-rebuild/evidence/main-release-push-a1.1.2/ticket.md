<!-- PL: Specyfikacja zmiany `Tools:` hooka pre-push według D-318 po tagu a1.1.2: jednorazowy wyjątek `main` przechodzi
z pełnego SHA a1.1.1 na pełny SHA a1.1.2, więc hook przepuszcza push `refs/heads/main` wyłącznie na a1.1.2 i wyłącznie
jako fast-forward, a ponowny push a1.1.1, każdy inny SHA, usunięcie i tag nadal odrzuca. Stan: zrobione, recenzja w
`review.md`. -->

# The pre-push hook lets main move once more, by fast-forward, from a1.1.1 to a1.1.2 (D-318)

## Problem

- D-318 (Adrian, 2026-12-31, to Q-204: "Q-204 dzisiaj jak najszybciej"): option (a), which the question made the consent to this
  change of the hook and to the move of the public `main` to the commit of the tag `a1.1.2`, on the condition that the gate and
  GitHub's run at `438df81c` are green and that commit adds only the close's records.
- The commit is `184c6e59821aef65cab7ede41e288ab8df67b0ea` (`Stage 11: close (a1.1.2)`). At it, `adrian-rebuild/tools/pre-push` holds
  `release_sha=e1389bdf22933f030a713a93f98d033374c53a1c` (`a1.1.1`), so `git push origin 184c6e59821aef65cab7ede41e288ab8df67b0ea:refs/heads/main` is refused.
- GitHub's `main` is `e1389bdf…` (`a1.1.1`), an ancestor of `a1.1.2`; the seat's `seat/deploy.ts` deploys only commits of
  `origin/main` (R-267).
- The gate is green (`evidence/gate-time-a1.1.2.md`), and GitHub's run `52972364759` for `438df81c` ended `success`; `git diff
  --stat 438df81c a1.1.2` names files of `adrian-rebuild/` alone.

## Change

1. `adrian-rebuild/tools/pre-push`: `release_sha` becomes `184c6e59821aef65cab7ede41e288ab8df67b0ea` (`git rev-parse
   'a1.1.2^{commit}'`), and the refusal and the comments name `a1.1.2`; no other rule changes.
2. `adrian-rebuild/tools/test-pre-push.sh`: the previous release becomes `a1.1.1`, written as its full SHA; the tag case
   names `a1.1.2`.

## Out of scope

- The push itself, the main session's after this commit, judged by the auto-mode check (`plan.md` → `## Commands`).
- The hook's rule for other branches, Adrian's to decide with the work after this release.

## Acceptance

- AC-1: `sh adrian-rebuild/tools/test-pre-push.sh` → exit 0, every line `ok`.
- AC-2: `git rev-parse 'a1.1.2^{commit}'` equals the hook's `release_sha` (`sed -n 's/^release_sha=//p'
  adrian-rebuild/tools/pre-push`).
- AC-3: `sh adrian-rebuild/tools/test-pre-push.sh "$(git rev-parse --path-format=absolute --git-path hooks/pre-push)"` →
  exit 0, after `sh adrian-rebuild/tools/install-hooks.sh`, which the main session ran.
- AC-4 (judgment): the changed test failed before the change of `pre-push` (`outcome.md`); in the hook only the value of
  `release_sha` and the texts naming it change; the fast-forward, deletion and well-formedness checks apply to `main` as
  before; the test needs no network.

## Migration

None: a tool of the rebuild.

## Risk

- A wrong SHA in the hook refuses the push of `main` or, were it another descendant of `a1.1.1`, lets that one commit
  through; AC-2 rules both out before the push.

## Rollback

`git revert` of this `Tools:` commit; `sh adrian-rebuild/tools/install-hooks.sh`.

## Decisions
