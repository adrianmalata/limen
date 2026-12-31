<!-- PL: Wynik zmiany `Tools:` hooka pre-push (D-318, 31.12, przy 184c6e59 = a1.1.2): wyjątek `main` przechodzi z SHA
a1.1.1 na SHA a1.1.2. Zmieniony test padł na starym hooku w dwóch liniach, po zmianie przechodzi w całości, także na
zainstalowanej kopii. Stan: zrobione. -->

# Outcome: the pre-push hook lets main move once more, by fast-forward, from a1.1.1 to a1.1.2

## What was done

1. `adrian-rebuild/tools/pre-push`: `release_sha=184c6e59821aef65cab7ede41e288ab8df67b0ea`, in place of `e1389bdf…`; the refusal, the
   comment and the Polish summary name `a1.1.2` and D-318. No rule of the hook changed.
2. `adrian-rebuild/tools/test-pre-push.sh`: the previous release is `a1.1.1` (`e1389bdf22933f030a713a93f98d033374c53a1c`), the tag case
   names `a1.1.2`.

## Proof

- With the test changed and the hook not: `sh adrian-rebuild/tools/test-pre-push.sh` → exit 1:
  - "FAIL release sha of the hook is still the previous release a1.1.1"
  - "FAIL main to the previous release by fast-forward: expected exit nonzero, got 0"
  every other line `ok`.
- AC-1 after the change → exit 0, 21 lines `ok`.
- AC-2 → equal.
- AC-3: `sh adrian-rebuild/tools/install-hooks.sh` → exit 0; the test on the installed copy → 21 lines `ok`.

## Deviations

None.

## Open points

- The push of `main` follows this commit, by the main session.
- The hook lets through only `limen-a1.1.0` and this one SHA of `main`; the next branch or release needs a change of it.
