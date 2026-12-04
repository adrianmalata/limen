<!-- PL: Specyfikacja zmiany narzędzia `night.mjs` według D-212: nocny `claude -p` dostaje zmienną
BASH_MAX_TIMEOUT_MS=1800000, bo w nocy nie ma poleceń w tle (D-026), a bramka (575–583 s) i `fails-before.mjs` na
pierwszym planie trafiały w limit 600 s narzędzia Bash. Kształt ticket.md dla recenzji rebuild-reviewer (forma D-105),
bez numeru R-NNN. Stan: zamknięty 4.12 przez `limen-rebuild-75`: recenzja PASS w dwóch rundach (review.md), wynik
w outcome.md. -->

# `night.mjs` raises the Bash limit of the night's session to 30 minutes

## Problem

The gate grew to 575–583 s in the night of 2026-12-04 (R-152: 582.7 s and 575.0 s; R-154: 576.6 s), against the
600 s limit of Claude Code's Bash tool, and R-152's first `fails-before.mjs` call was killed at that limit after its
test run had ended at 599.2 s, so its verdict was lost (`plan.md` → `## State`, night run 2 of 2026-12-04). By day the
gate runs as a background task, which has no such limit (D-176); at night background commands are off (D-026), so the
gate and `fails-before.mjs` run in the foreground, and every ticket adds tests.

Facts at `d0db20c`:
1. `night.mjs` sets one variable in the environment of each `claude -p` run: `const FOREGROUND = {
   CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: "1" }` (`adrian-rebuild/tools/night.mjs:46`), spread into the child's
   environment at `adrian-rebuild/tools/night.mjs:290`. `test-night.mjs` checks it through a fake `claude` that
   records the variable (`adrian-rebuild/tools/test-night.mjs:47-48`, the D-026 test at `:154-169`).
2. Claude Code 2.1.336 (the version on the laptop, `claude --version`) computes the Bash tool's largest timeout from
   the environment; its bundle holds `var a=120000,s=600000; function a9(n=process.env){let
   e=n.BASH_DEFAULT_TIMEOUT_MS; …return a}` and `function Npe(n=process.env){let e=n.BASH_MAX_TIMEOUT_MS;if(e){let
   t=oy(e);if(!isNaN(t)&&t>0)return Math.max(t,a9(n))}return Math.max(s,a9(n))}`: with `BASH_MAX_TIMEOUT_MS` set the
   largest timeout is that value (at least the default), without it 600000 ms. With background commands off, the
   requested timeout is not shortened for an automatic move to the background: `function S0n({requestedTimeoutMs:n,
   isMainAgent:e,canAutoBackground:t,…}){if(!t)return n;…}`.
3. A live check on the laptop, 2026-12-04, 07:07:01–07:17:25 UTC: two `claude -p` runs (Claude Code 2.1.336, model
   Haiku, outside the repository, `--allowedTools 'Bash(node:*)'`), both with `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1`,
   each asked to run `node -e "setTimeout(()=>console.log('waited-620'),620000)"` with the Bash tool's `timeout` of
   700000 ms. Without `BASH_MAX_TIMEOUT_MS` the run replied `Error: Exit code 143, "Command timed out after 10m 0s".
   The command did not print waited-620.`; with `BASH_MAX_TIMEOUT_MS=900000` it replied `waited-620`.
4. The gate's own bound per test is `--test-timeout=180000` in the `check` script (`package.json:26`), so a hung
   test ends in 180 s; the whole run has no bound of its own besides the Bash tool's.

Rules: z. 1 (a hard bound that ends loudly), z. 14 (a guarantee in code, not prose), D-026 (night runs keep
background commands off), D-176 (the gate by day as a background task), D-105's form (a `Tools:` change with its test
first and a review).

## Change

1. `adrian-rebuild/tools/night.mjs`: `FOREGROUND` also sets `BASH_MAX_TIMEOUT_MS: "1800000"` (30 minutes, about three
   times the gate's 583 s), with a comment naming D-212; the Polish summary names the variable.
2. Test first, failing at `d0db20c`, in `adrian-rebuild/tools/test-night.mjs`: the fake `claude` also records
   `BASH_MAX_TIMEOUT_MS`; a test "D-212: …" sets the runner's own variable to `600000` and expects `1800000` in the
   child, so only the runner can give that value; the D-026 test and the new one share one helper that sets and
   restores the runner's variable. The Polish summary names the test.
3. By the main session, since the plan is a reserved path (D-015): `plan.md` → `## Decisions` → D-212, and
   `## Agents` → protocol step 4: the gate and `fails-before.mjs` run as background tasks by day (D-176) and in the
   foreground at night with the Bash tool's `timeout` of 1800000 ms, the limit `night.mjs` raises (D-212).

## Out of scope

- `BASH_DEFAULT_TIMEOUT_MS`: not set, so every other command of a night keeps the 120 s default and a hung command
  ends in two minutes; the session passes the gate's `timeout` itself (Change 3). A forgotten `timeout` cuts the gate
  at 120 s, loudly, with no verdict, as today at 600 s.
- Day sessions (`handover.mjs`): the gate runs as a background task by day (D-176).
- The gate's own run time (the test concurrency of `package.json`, the slowest files): a product change, a ticket of
  its own if the gate nears 30 minutes.

## Acceptance

- AC-1: `node --test adrian-rebuild/tools/test-night.mjs` → exit 0.
- AC-2: `npx biome check --error-on-warnings adrian-rebuild/tools` → exit 0; `node adrian-rebuild/tools/check.mjs` →
  exit 0.
- AC-3: `git grep -n -e 'BASH_MAX_TIMEOUT_MS: "1800000"' -- adrian-rebuild/tools/night.mjs` → exit 0 (exit 1 at
  `d0db20c`).

## Migration

None: the next night's runner sets the variable; no file on disk changes its form.

## Risk

- The variable is Claude Code's, not the repository's: a later Claude Code may rename or drop it, and the test proves
  only that the runner sets it. Then the gate is cut at 600 s again, loudly, with no verdict (fact 2), never a silent
  pass; the night's first gate past 600 s shows it.
- A command that hangs while the session passed a timeout of 1800000 ms holds the night up to 30 minutes; only the
  gate and `fails-before.mjs` get that timeout (Change 3).

## Rollback

`git revert` of the `Tools:` commit.

## Decisions

1. 2026-12-04, settled by the session under D-183 (`limen-rebuild-75`; Adrian agreed at about 05:20 that a `Tools:`
   change lets the gate run past 600 s with its verdict kept, the handover of 2026-12-04, act 2): the limit is raised
   for the night's `claude -p` by an environment variable of the runner, as D-026's variable is. Rejected: (a) the test
   run split into shards, each gate call under 600 s (two or more calls per gate, `tsc` and Biome repeated, the gate
   no longer `npm run check` as is, and the split grows with the tests); (b) a detached gate with a wait command (a
   process that outlives a cut session, a liveness record, and a command that stands in for waiting, which D-026 (3)
   forbids); (c) background commands at night (D-026).
2. 2026-12-04, review round 1 (`review.md`), the main session's fix F1 of note 2 (D-053 (2): a fix in code files gets
   a round): the comment lines and the two code lines the change made wider than Biome's `lineWidth` of 120 are
   wrapped (the Polish summaries of `night.mjs` and `test-night.mjs`, the fake `claude`'s comment and its record line,
   the D-212 test's name); notes 1 and 3 no change.
