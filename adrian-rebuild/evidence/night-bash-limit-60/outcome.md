<!-- PL: Wynik zmiany narzędzia night.mjs według D-284 (19.12, limen-rebuild-129): nocny claude -p dostaje
BASH_MAX_TIMEOUT_MS=3600000, protokół w plan.md mówi 3600000 ms dla bramki i fails-before w nocy; test padł przed zmianą,
recenzja PASS w rundzie 1. -->

# Outcome of the `night.mjs` limit change (D-284)

## What was done

- `adrian-rebuild/tools/test-night.mjs`: the test "D-212, D-284: claude runs with BASH_MAX_TIMEOUT_MS=3600000, so a
  foreground gate may outlast 30 minutes" asserts `"3600000"`.
- `adrian-rebuild/tools/night.mjs`: `FOREGROUND`'s `BASH_MAX_TIMEOUT_MS` is `"3600000"`, its comment says why.
- `plan.md`: D-284; `## Agents` → protocol step 4 says 3600000 ms.

## Fails before

`node --test adrian-rebuild/tools/test-night.mjs` with the changed test at `0272807b`'s `night.mjs` → exit 1, one test
failed: "D-212, D-284: …", `actual: '1800000'`, expected `'3600000'`.

## Proof

- `node --test adrian-rebuild/tools/test-night.mjs` → exit 0, 44/44.
- `git grep -n -F '1800000' -- adrian-rebuild/tools/night.mjs adrian-rebuild/tools/test-night.mjs` → exit 1.
- `node adrian-rebuild/tools/check.mjs` → exit 0; `npx biome check --error-on-warnings adrian-rebuild` → exit 0.

## Unmeasured

- Whether Claude Code 2.1.353 honours 3600000: the next night's gate shows it (a cap would cut it loudly, exit 143).
