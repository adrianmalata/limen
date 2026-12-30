<!-- PL: Wynik zmiany `Tools:` hooka pre-push (D-314, 30.12, przy e1389bdf = a1.1.1): wyjątek `main` przechodzi z SHA
a1.1.0 na SHA a1.1.1. Zmieniony test padł na starym hooku w dwóch liniach, po zmianie przechodzi w całości (21 z 21),
także na zainstalowanej kopii. Stan: zrobione. -->

# Outcome: the pre-push hook lets main move once more, by fast-forward, from a1.1.0 to a1.1.1

## What was done

1. `adrian-rebuild/tools/pre-push`: `release_sha=e1389bdf22933f030a713a93f98d033374c53a1c`, in place of `44dfc5dd…`; the refusal, the
   comment and the Polish summary name `a1.1.1` and D-314. No rule of the hook changed.
2. `adrian-rebuild/tools/test-pre-push.sh`: the previous release is `a1.1.0` (`44dfc5ddda890cd8d78fa5ab29d742a2fa97df69`), the tag case
   names `a1.1.1`; the long comment line that a1.1.0's review noted is wrapped.

## Proof

- With the test changed and the hook not: `sh adrian-rebuild/tools/test-pre-push.sh` → exit 1: "FAIL release sha of the
  hook is still the previous release a1.1.0" and "FAIL main to the previous release by fast-forward: expected exit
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
