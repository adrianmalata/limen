<!-- PL: Wynik zmiany `Tools:` hooka pre-push (D-282 (3), D-286 (1), 20.12, przy 617b2a0d = a1.0.0): hook przepuszcza
`refs/heads/main` wyłącznie na pełny SHA a1.0.0 i wyłącznie jako fast-forward, a każdy inny push `main`, usunięcie
i tag nadal odrzuca. Test czyta SHA z hooka i pożycza obiekty prawdziwego repozytorium; dwa nowe przypadki z exit 0
padły przed zmianą, po niej test przechodzi w całości, także na zainstalowanej kopii. Stan: zrobione. -->

# Outcome: the pre-push hook lets main move once, by fast-forward, to a1.0.0

## What was done

1. `adrian-rebuild/tools/pre-push`: `release_ref=refs/heads/main` and `release_sha=617b2a0d4cb1b130e5a2eacb50f7004b88802be1`
   (`git rev-parse 'a1.0.0^{commit}'`). A line whose remote ref is `release_ref` passes the ref check only when its
   local SHA equals `release_sha`; every other line keeps the check against `allowed_ref`. The well-formedness, deletion
   and fast-forward checks then apply to every line as before. The Polish summary names the exception.
2. `adrian-rebuild/tools/test-pre-push.sh`: the release SHA is read from the hook under test (`sed -n
   's/^release_sha=//p'`); the temporary repository gets the real repository's `objects` folder as an alternate, so the
   hook's `git merge-base` sees the release and its parents with no fetch; a SHA that is not a commit there fails the
   test at once. Seven new cases: `main` to the release by fast-forward from its parent, and with the bare SHA as the
   local ref (exit 0); from an unrelated tip, to the release's parent by fast-forward, deleting `main`, over the
   upstream URL and the tag `a1.0.0` (each exit ≠ 0). The Polish summary names them.

## Proof

- Before the change of `pre-push`, with the test changed: `sh adrian-rebuild/tools/test-pre-push.sh` → exit 1 at once:
  "FAIL release sha '' of the hook is not a commit of this repository" (the hook names no release).
- Before the change, against a copy of the old hook with only the line `release_sha=617b2a0d…` added and no exception:
  `sh adrian-rebuild/tools/test-pre-push.sh <copy>` → exit 1; the eleven earlier cases `ok`, and of the new ones
  "FAIL main to the release by fast-forward: expected exit 0, got nonzero" and "FAIL release sha to main: expected
  exit 0, got nonzero", the five refusals `ok`.
- After: AC-1 `sh adrian-rebuild/tools/test-pre-push.sh` → exit 0, every line `ok` (18).
- AC-2: `git rev-parse 'a1.0.0^{commit}'` equals the hook's `release_sha` → exit 0.
- AC-3: `sh adrian-rebuild/tools/install-hooks.sh` → exit 0 ("installed …/.git/hooks/pre-push"); the test against the
  installed copy → exit 0.
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.

## Unmeasured

- The push itself, `git push origin 617b2a0d4cb1b130e5a2eacb50f7004b88802be1:refs/heads/main`, after this commit;
  its check is D-286's: `git ls-remote origin refs/heads/main` against `git rev-parse 'a1.0.0^{commit}'`.
