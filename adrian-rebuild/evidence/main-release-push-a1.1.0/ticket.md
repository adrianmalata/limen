<!-- PL: Specyfikacja zmiany `Tools:` hooka pre-push według D-300 po tagu a1.1.0: jednorazowy wyjątek `main` przechodzi
z pełnego SHA a1.0.1 na pełny SHA a1.1.0, więc hook przepuszcza push `refs/heads/main` wyłącznie na a1.1.0 i wyłącznie
jako fast-forward (z a1.0.1), a ponowny push a1.0.1, każdy inny SHA, usunięcie i tag nadal odrzuca. Stan: zrobione,
recenzja w `review.md`. -->

# The pre-push hook lets main move once more, by fast-forward, from a1.0.1 to a1.1.0 (D-300)

## Problem

- D-300 (1) (Adrian, 2026-12-22, to Q-201 (c)): "His letter is also the consent the sheet named: a new branch (D-282 (3)),
  `limen-a1.1.0`; the `pre-push` hook changed for it and for `main` at the release; the push of `main` after a green gate
  and a green run on GitHub's runner."
- At `44dfc5dd`, `adrian-rebuild/tools/pre-push` holds `release_sha=658fa45a85fb16a74aa7fad30e74f36bf5b5bae2` (`a1.0.1`),
  so `git push origin 44dfc5ddda890cd8d78fa5ab29d742a2fa97df69:refs/heads/main` is refused.
- GitHub's `main` is `658fa45a…` (`a1.0.1`), an ancestor of `a1.1.0` (`44dfc5ddda890cd8d78fa5ab29d742a2fa97df69`, `Stage
  10: close (a1.1.0)`); the seat's `seat/deploy.ts` deploys only commits of `origin/main` (R-267).
- Both conditions hold: the gate is green (`evidence/gate-time-a1.1.0.md`), and GitHub's run `51057015628` for `85822ecf`,
  whose code `a1.1.0` has, ended `success`.

## Change

1. `adrian-rebuild/tools/pre-push`: `release_sha` becomes `44dfc5ddda890cd8d78fa5ab29d742a2fa97df69` (`git rev-parse
   'a1.1.0^{commit}'`), and the refusal and the comments name `a1.1.0`; no other rule changes.
2. `adrian-rebuild/tools/test-pre-push.sh`: the previous release becomes `a1.0.1`, written as its full SHA; the tag case
   names `a1.1.0`.

## Out of scope

- The push itself, the main session's after this commit, judged by the auto-mode check (`plan.md` → `## Commands`).
- The hook's rule for other branches, Adrian's to decide with the work after this release.

## Acceptance

- AC-1: `sh adrian-rebuild/tools/test-pre-push.sh` → exit 0, every line `ok`.
- AC-2: `git rev-parse 'a1.1.0^{commit}'` equals the hook's `release_sha` (`sed -n 's/^release_sha=//p'
  adrian-rebuild/tools/pre-push`).
- AC-3: `sh adrian-rebuild/tools/test-pre-push.sh "$(git rev-parse --path-format=absolute --git-path hooks/pre-push)"` →
  exit 0, after `sh adrian-rebuild/tools/install-hooks.sh`, which the main session ran.
- AC-4 (judgment): the changed test failed before the change of `pre-push` (`outcome.md`); in the hook only the value of
  `release_sha` and the texts naming it change; the fast-forward, deletion and well-formedness checks apply to `main` as
  before; the test needs no network.

## Migration

None: a tool of the rebuild.

## Risk

- A wrong SHA in the hook refuses the push of `main` or, were it another descendant of `a1.0.1`, lets that
  one commit through; AC-2 rules both out before the push.

## Rollback

`git revert` of this `Tools:` commit; `sh adrian-rebuild/tools/install-hooks.sh`.

## Decisions
