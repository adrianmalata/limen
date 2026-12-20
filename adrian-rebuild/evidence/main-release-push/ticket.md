<!-- PL: Specyfikacja zmiany `Tools:` hooka pre-push według D-282 (3) i D-286 (1), po tagu a1.0.0 i zielonej bramce
na jego commicie: jednorazowy wyjątek przepuszcza push `refs/heads/main` wyłącznie na pełny SHA a1.0.0 i wyłącznie jako
fast-forward, a każdy inny push `main`, usunięcie i tag nadal odrzuca. Test bierze SHA z samego hooka i obiekty
prawdziwego repozytorium, bez sieci. Stan: zrobione, recenzja w `review.md`. -->

# The pre-push hook lets main move once, by fast-forward, to a1.0.0 (D-282 (3), D-286 (1))

## Problem

- D-282 (3) (Adrian, 2026-12-18, to Q-189): "at the closing gate, after `a1.0.0`, `main` fast-forwards to it, done by
  the session after Adrian's explicit yes at that gate, with a one-time exception of the `pre-push` hook in a `Tools:`
  commit with its test".
- D-286 (1) (Adrian, 2026-12-19, to Q-192 (a)): "after the tag `a1.0.0` and a green gate on its commit, the session
  makes the `Tools:` commit with the `pre-push` hook's one-time exception for `a1.0.0`'s SHA and its test, installs the
  hook again and pushes `main` by fast-forward to `a1.0.0`, before his step 9.0".
- At `617b2a0d`, `adrian-rebuild/tools/pre-push` refuses every remote ref but `refs/heads/adrian-rebuild`
  (`[ "$remote_ref" = "$allowed_ref" ] || refuse …`), so `git push origin <sha>:refs/heads/main` is refused.
- GitHub's `main` is `3b5edd7c80105723eae9ac0729076d362deb3feb` (`rebuild-base`), an ancestor of `a1.0.0`; from
  `a1.0.0` on `seat/deploy.ts` deploys only commits of `origin/main` (R-267), so a rollback by 0.7 and the next release
  need `main` at `a1.0.0`.

## Change

1. `adrian-rebuild/tools/pre-push`: one more allowed line, `refs/heads/main`, only when its local SHA is exactly
   `release_sha`, the full SHA of `a1.0.0` written in the hook; the existing checks then apply to it unchanged (a
   well-formed line, no deletion, the remote SHA an ancestor of the local one). Every other push of `main`, every other
   branch and every tag stay refused. The Polish summary names the exception.
2. `adrian-rebuild/tools/test-pre-push.sh`: the release SHA is read from the hook under test; the temporary repository
   borrows the real repository's objects (`objects/info/alternates`), so the hook's `git merge-base` sees `a1.0.0` and its
   parent without a fetch. New cases: `main` to `a1.0.0` by fast-forward from its parent → exit 0; `main` to
   `a1.0.0` from an unrelated tip (not fast-forward) → exit ≠ 0; `main` to `a1.0.0`'s parent → exit ≠ 0; deleting
   `main` → exit ≠ 0; the tag `a1.0.0` → exit ≠ 0. The case "push to main" (another SHA) stays.

## Out of scope

- The push itself (`git push origin <full sha>:refs/heads/main`), the main session's after this commit, judged by the
  auto-mode check (`## Commands`).
- Removing the exception after the push: once `main` holds `a1.0.0`, a second push of the same SHA is a no-op and any
  other SHA is refused, so the exception cannot move `main` again.

## Acceptance

- AC-1: `sh adrian-rebuild/tools/test-pre-push.sh` → exit 0, every line `ok`.
- AC-2: `git rev-parse 'a1.0.0^{commit}'` equals the hook's `release_sha` (`sed -n 's/^release_sha=//p'
  adrian-rebuild/tools/pre-push`).
- AC-3: `sh adrian-rebuild/tools/install-hooks.sh` → exit 0, then `sh adrian-rebuild/tools/test-pre-push.sh
  "$(git rev-parse --path-format=absolute --git-path hooks/pre-push)"` → exit 0.
- AC-4 (judgment): the new cases failed before the change of `pre-push` (`outcome.md`); only `refs/heads/main` at
  exactly `release_sha` is added; the fast-forward, deletion and well-formedness checks apply to it as to
  `adrian-rebuild`; the test needs no network.

## Migration

None: a tool of the rebuild.

## Risk

- A wrong SHA in the hook refuses the push of `main` (AC-2 catches it before the push); it cannot let another commit
  through, since the comparison is exact.

## Rollback

`git revert` of this `Tools:` commit; `sh adrian-rebuild/tools/install-hooks.sh`.

## Decisions
