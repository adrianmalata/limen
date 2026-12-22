<!-- PL: Wynik zmiany `Tools:` hooka pre-push (D-300, 22.12, przy 44dfc5dd = a1.1.0): wyjątek `main` przechodzi z SHA
a1.0.1 na SHA a1.1.0. Zmieniony test padł na starym hooku w dwóch liniach, po zmianie przechodzi w całości (21 z 21),
także na zainstalowanej kopii. Stan: zrobione. -->

# Outcome: the pre-push hook lets main move once more, by fast-forward, from a1.0.1 to a1.1.0

## What was done

1. `adrian-rebuild/tools/pre-push`: `release_sha=44dfc5ddda890cd8d78fa5ab29d742a2fa97df69`, in place of `658fa45a…`; the
   refusal, the comment and the Polish summary name `a1.1.0` and D-300. No rule of the hook changed.
2. `adrian-rebuild/tools/test-pre-push.sh`: the previous release is `a1.0.1`
   (`658fa45a85fb16a74aa7fad30e74f36bf5b5bae2`), the tag case names `a1.1.0`.

## Proof

- With the test changed and the hook not: `sh adrian-rebuild/tools/test-pre-push.sh` → exit 1: "FAIL release sha of the
  hook is still the previous release a1.0.1" and "FAIL main to the previous release by fast-forward: expected exit
  nonzero, got 0"; the other 20 lines `ok`. "main from the previous release to the release by fast-forward" passes against
  the old hook too, where it is a no-op push; the first FAIL line stands for it.
- AC-1 after the change → exit 0, 21 lines `ok`.
- AC-2 → equal.
- AC-3: `sh adrian-rebuild/tools/install-hooks.sh` → exit 0; the test on the installed copy → 21 lines `ok`.

## Deviations

None.

## Open points

- The push of `main` follows this commit, by the main session.
- The hook lets through only `limen-a1.1.0` and this one SHA of `main`; the next branch or release needs a change of it.
