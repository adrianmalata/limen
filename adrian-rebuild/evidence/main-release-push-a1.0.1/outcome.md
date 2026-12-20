<!-- PL: Wynik zmiany `Tools:` hooka pre-push (D-290, 20.12, przy 658fa45a = a1.0.1): wyjątek `main` przechodzi z SHA
a1.0.0 na SHA a1.0.1, więc hook przepuszcza `refs/heads/main` wyłącznie na a1.0.1 i wyłącznie jako fast-forward, także
z a1.0.0, a ponowny push a1.0.0, każdy inny SHA, usunięcie i tag nadal odrzuca. Test na starym hooku padł w dwóch
nowych przypadkach, po zmianie przechodzi w całości (20 z 20), także na zainstalowanej kopii. Stan: zrobione. -->

# Outcome: the pre-push hook lets main move once more, by fast-forward, from a1.0.0 to a1.0.1

## What was done

1. `adrian-rebuild/tools/pre-push`: `release_sha=658fa45a85fb16a74aa7fad30e74f36bf5b5bae2` (`git rev-parse
   'a1.0.1^{commit}'`), in place of `617b2a0d…` (`a1.0.0`); the refusal names `a1.0.1`, the comment above the line names
   D-290, and the Polish summary names the new SHA's tag. No rule of the hook changed.
2. `adrian-rebuild/tools/test-pre-push.sh`: the previous release, `a1.0.0`, is written in the test as
   `previous=617b2a0d4cb1b130e5a2eacb50f7004b88802be1` (a fresh clone has no local tags); the test fails when the hook's
   release is still that SHA; two new cases: `main` from `a1.0.0` to the release by fast-forward → exit 0 (the move
   D-290 makes) and `main` to `a1.0.0` by fast-forward from its parent → exit ≠ 0 (the exception moves on, it does not
   widen); the tag case names `refs/tags/a1.0.1`. The Polish summary names the change.

## Proof

- Before the change of `pre-push`, with the test changed: `sh adrian-rebuild/tools/test-pre-push.sh` → exit 1:
  "FAIL release sha of the hook is still the previous release a1.0.0" and "FAIL main to the previous release by
  fast-forward: expected exit nonzero, got 0"; the other 19 lines `ok`. The case "main from the previous release to the
  release by fast-forward" passed against the old hook too, since there the release is `a1.0.0` itself and the push is
  a no-op; the first FAIL line covers it.
- After: AC-1 `sh adrian-rebuild/tools/test-pre-push.sh` → exit 0, every line `ok` (20).
- AC-2: `git rev-parse 'a1.0.1^{commit}'` equals the hook's `release_sha` → exit 0.
- AC-3: `sh adrian-rebuild/tools/install-hooks.sh` → exit 0 ("installed …/.git/hooks/pre-push"), then `sh
  adrian-rebuild/tools/test-pre-push.sh "$(git rev-parse --path-format=absolute --git-path hooks/pre-push)"` → exit 0, 20
  lines `ok`.
- `node adrian-rebuild/tools/check.mjs` → exit 0; `npx biome check --error-on-warnings adrian-rebuild` → exit 0.

## Deviations

1. AC-4 asks that the two new cases fail before the change; only "main to the previous release by fast-forward" can.
   Against the old hook "main from the previous release to the release by fast-forward" is a no-op push (the old
   release is `a1.0.0` itself), so it passes; the guard line "release sha of the hook is still the previous release
   a1.0.0" fails in its place, so the test as a whole fails before the change (`review.md`, finding 1).

## Open points

- The push of `main` itself follows this commit, by the main session (`ticket.md` → Out of scope).
- The hook lets through only `adrian-rebuild` and this one SHA of `main`; work on a new branch after the rebuild needs a
  change of it, Adrian's to decide with that work (`plan.md` → `## State` → Next).
