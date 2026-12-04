<!-- PL: Wynik zmiany narzędzia według D-212: `night.mjs` ustawia nocnemu `claude -p` zmienną
BASH_MAX_TIMEOUT_MS=1800000 obok zmiennej D-026, więc bramka i `fails-before.mjs` na pierwszym planie mogą trwać do
30 min zamiast 600 s. Dowód: test nocy 44/44 (przed zmianą 43/44, pada tylko nowy test D-212), Biome, tsc i check.mjs
z kodem 0 oraz próba na żywo z Claude Code 2.1.336 (620 s ucięte po 600 s bez zmiennej, ukończone z nią). Stan:
zamknięty: recenzja PASS w rundach 1 i 2 (review.md). -->

# Outcome: `night.mjs` raises the Bash limit of the night's session to 30 minutes (D-212)

## Done

- `adrian-rebuild/tools/night.mjs`: `FOREGROUND` sets `BASH_MAX_TIMEOUT_MS: "1800000"` beside
  `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: "1"`, with a comment naming D-212; the Polish summary names the variable.
- `adrian-rebuild/tools/test-night.mjs`: the fake `claude` records `BASH_MAX_TIMEOUT_MS` as `bashMax`; the helper
  `runWithVariable` sets the runner's own variable and restores it in `finally`, used by the D-026 test and by the new
  test "D-212: claude runs with BASH_MAX_TIMEOUT_MS=1800000, so a foreground gate may outlast 600 s", which sets the
  runner's variable to `600000` and expects `1800000` in the child.
- `adrian-rebuild/plan.md`: D-212 in `## Decisions`; `## Agents` → protocol step 4: the gate and `fails-before.mjs`
  run as background tasks by day (D-176) and in the foreground at night with the Bash tool's `timeout` of 1800000 ms.

## Fails before

- The test first, against `d0db20c`'s `night.mjs`: `node --test adrian-rebuild/tools/test-night.mjs` → tests 44, pass
  43, fail 1: the D-212 test, `actual: '600000', expected: '1800000'`. The reviewer repeated it in its scratchpad with
  the same result (`review.md` → round 1, note 1).

## Proof

- `node --test adrian-rebuild/tools/test-night.mjs` → exit 0, tests 44, pass 44 (AC-1).
- `npx biome check --error-on-warnings adrian-rebuild/tools` → exit 0, 36 files; `node adrian-rebuild/tools/check.mjs`
  → exit 0, `0 errors` (AC-2).
- `git grep -n -e 'BASH_MAX_TIMEOUT_MS: "1800000"' -- adrian-rebuild/tools/night.mjs` → exit 0 (AC-3).
- `npx tsc --noEmit` → exit 0.
- The live check of `ticket.md` → fact 3: with background commands off, a 620 s command under a requested `timeout`
  of 700000 ms is cut at 600 s without `BASH_MAX_TIMEOUT_MS` and finishes with it.
- The full gate was not run: the change touches no file under `src`, `test`, `hook`, `seat`, `templates` or `bin`.

## Deviations

- None from `## Change`. Round 1's fix F1 wrapped two code lines the change made wider than 120 columns as well as
  the comment lines the note named (`ticket.md` → Decision 2).

## Unmeasured

- Whether the night's own `claude -p` honours the variable is shown by the live check on the laptop's Claude Code
  2.1.336, not by a night run; the first night gate that takes over 600 s confirms it (Risk 1).

## Open points

1. The night's `timeout` of 1800000 ms for the gate is prose in `## Agents` → protocol step 4; a session that forgets it
   gets the 120 s default and a loud cut (`ticket.md` → Out of scope 1).
