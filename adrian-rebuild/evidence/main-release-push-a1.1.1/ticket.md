<!-- PL: Specyfikacja zmiany `Tools:` hooka pre-push według D-314 po tagu a1.1.1: jednorazowy wyjątek `main` przechodzi
z pełnego SHA a1.1.0 na pełny SHA a1.1.1, więc hook przepuszcza push `refs/heads/main` wyłącznie na a1.1.1 i wyłącznie
jako fast-forward, a ponowny push a1.1.0, każdy inny SHA, usunięcie i tag nadal odrzuca. Stan: zrobione, recenzja w
`review.md`. -->

# The pre-push hook lets main move once more, by fast-forward, from a1.1.0 to a1.1.1 (D-314)

## Problem

- D-314 (Adrian, 2026-12-30, to Q-203: "Będziemy wdrażać jutro rano o 8:00"): option (a) at an hour he names, which the
  question made the consent to this change of the hook and to the move of the public `main` to
  `e1389bdf22933f030a713a93f98d033374c53a1c`.
- At `e1389bdf`, `adrian-rebuild/tools/pre-push` holds `release_sha=44dfc5ddda890cd8d78fa5ab29d742a2fa97df69` (`a1.1.0`), so
  `git push origin e1389bdf22933f030a713a93f98d033374c53a1c:refs/heads/main` is refused.
- GitHub's `main` is `44dfc5dd…` (`a1.1.0`), an ancestor of `a1.1.1` (`Stage 11: close (a1.1.1)`); the seat's
  `seat/deploy.ts` deploys only commits of `origin/main` (R-267).
- The gate is green (`evidence/gate-time-a1.1.1.md`), and GitHub's run `52821800809` for `e1389bdf` itself ended `success`.

## Change

1. `adrian-rebuild/tools/pre-push`: `release_sha` becomes `e1389bdf22933f030a713a93f98d033374c53a1c` (`git rev-parse
   'a1.1.1^{commit}'`), and the refusal and the comments name `a1.1.1`; no other rule changes.
2. `adrian-rebuild/tools/test-pre-push.sh`: the previous release becomes `a1.1.0`, written as its full SHA; the tag case
   names `a1.1.1`.

## Out of scope

- The push itself, the main session's after this commit, judged by the auto-mode check (`plan.md` → `## Commands`).
- The hook's rule for other branches, Adrian's to decide with the work after this release.

## Acceptance

- AC-1: `sh adrian-rebuild/tools/test-pre-push.sh` → exit 0, every line `ok`.
- AC-2: `git rev-parse 'a1.1.1^{commit}'` equals the hook's `release_sha` (`sed -n 's/^release_sha=//p'
  adrian-rebuild/tools/pre-push`).
- AC-3: `sh adrian-rebuild/tools/test-pre-push.sh "$(git rev-parse --path-format=absolute --git-path hooks/pre-push)"` →
  exit 0, after `sh adrian-rebuild/tools/install-hooks.sh`, which the main session ran.
- AC-4 (judgment): the changed test failed before the change of `pre-push` (`outcome.md`); in the hook only the value of
  `release_sha` and the texts naming it change; the fast-forward, deletion and well-formedness checks apply to `main` as
  before; the test needs no network.

## Migration

None: a tool of the rebuild.

## Risk

- A wrong SHA in the hook refuses the push of `main` or, were it another descendant of `a1.1.0`, lets that one commit
  through; AC-2 rules both out before the push.

## Rollback

`git revert` of this `Tools:` commit; `sh adrian-rebuild/tools/install-hooks.sh`.

## Decisions
