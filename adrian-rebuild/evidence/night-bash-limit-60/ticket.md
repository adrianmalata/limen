<!-- PL: Specyfikacja zmiany narzędzia `night.mjs` według D-284: nocny `claude -p` dostaje BASH_MAX_TIMEOUT_MS=3600000
zamiast 1800000 (D-212), bo bramka z testami narzędzi trwała w nocy 18/19.12 około 36 min i narzędzie Bash ubiło ją po 30
min, a noc skończyła się cannot-wait. Kształt ticket.md dla recenzji rebuild-reviewer (forma D-105), bez numeru R-NNN.
Stan: napisany 19.12 przez `limen-rebuild-129`. -->

# `night.mjs` raises the Bash limit of the night's session to 60 minutes

## Problem

- D-212 (settled by `limen-rebuild-75` under D-183): "`night.mjs` sets `BASH_MAX_TIMEOUT_MS=1800000` in the environment
  of each `claude -p` run, beside D-026's variable, and at night the main session passes the Bash tool's `timeout` of
  1800000 ms to the gate and to `fails-before.mjs` (`## Agents`, protocol step 4)". Why then: the gate took 575–583 s.
- Now: the gate's tests took 25.5 min (R-260, R-082, by night), 28.6 (R-265), 29.2 (R-258), 32.8 (R-264) and 26.6
  (R-266) by day, plus `tsc`, Biome and the tools' tests (D-213). In the night of D-283 R-266's gate was killed at
  1800000 ms (exit 143, no `--out` file), its tests ran 15–65 % slower than by day, and the night ended `cannot-wait`
  at about 22:55 with nothing committed (`state-log.md`, the night's entry). Every further night meets the same bound.
- Facts at `0272807b`: `adrian-rebuild/tools/night.mjs:49` `const FOREGROUND = { CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: "1",
  BASH_MAX_TIMEOUT_MS: "1800000" };`; `adrian-rebuild/tools/test-night.mjs:182` "D-212: claude runs with
  BASH_MAX_TIMEOUT_MS=1800000, so a foreground gate may outlast 600 s" asserts `"1800000"` (`:185`). Claude Code 2.1.353
  says "the user … can raise the max with BASH_MAX_TIMEOUT_MS" (its bundle's text); the night showed that it honours
  1800000. No upper cap was found in the bundle; a cap below 3600000 would cut the gate loudly as tonight (exit 143,
  no verdict), never a silent pass.
- Rules: z. 1 (a hard bound that ends loudly), D-026 (no background commands at night), D-105's form (a `Tools:` change
  with its test first and a review), D-183 (D-212 was a session's settlement).

## Change

1. `adrian-rebuild/tools/test-night.mjs`: the D-212 test asserts `BASH_MAX_TIMEOUT_MS` `"3600000"` and names D-284; it
   fails at `0272807b`. The Polish summary names the value.
2. `adrian-rebuild/tools/night.mjs`: `FOREGROUND`'s `BASH_MAX_TIMEOUT_MS` is `"3600000"` (60 minutes, about 1.6 times
   tonight's gate), with a comment naming D-212 and D-284; the Polish summary names the value.
3. `plan.md` → `## Agents`, protocol step 4: the Bash tool's `timeout` at night is 3600000 ms (D-212, D-284); D-284
   in `## Decisions` (the main session).

## Out of scope

- A faster gate (shards, fewer slow tests): a later ticket if the gate nears 60 minutes.
- `BASH_DEFAULT_TIMEOUT_MS` stays unset (D-212).

## Acceptance

- AC-1: `node --test adrian-rebuild/tools/test-night.mjs` → exit 0.
- AC-2: `git grep -n -F '1800000' -- adrian-rebuild/tools/night.mjs adrian-rebuild/tools/test-night.mjs` → exit 1 (no
  match).
- AC-3: `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-4: `npx biome check --error-on-warnings adrian-rebuild` → exit 0.

## Migration

None: a night started after this commit reads the new value; a running `night.mjs` keeps its own.

## Risk

- A hung gate at night now holds the run up to 60 minutes before it is cut; the tests' own `--test-timeout=180000`
  still ends a hung test in 180 s.

## Rollback

`git revert` of this `Tools:` commit.

## Decisions
