<!-- PL: Wynik zmiany narzędzi według D-216 (3): `fails-before.mjs` uruchamia testy bez `--test-force-exit`, więc
proces pliku testów kończy się sam i żaden raport z kolejki jego stdout nie ginie (przyczyna z R-158), a komentarz
`gate.mjs` mówi prawdę: limit czasu testu nazywa zawieszony test, ale otwarty uchwyt nadal trzyma plik i bramkę. Dowód:
nowy test pada na `c3b6d58` (3 z 3) i przechodzi po zmianie; testy narzędzi 689/689, Biome i check.mjs z kodem 0.
Stan: zamknięty, recenzja PASS w rundzie 1. -->

# Outcome: `fails-before.mjs` runs without `--test-force-exit`, and `gate.mjs` says what the test timeout does

## Done

- `adrian-rebuild/tools/fails-before.mjs`: `testRun` spawns `node --test --test-timeout=180000 <tests>`, without
  `--test-force-exit`, with a comment naming A-098, D-216 (3) and R-158's cause; the Polish summary says so.
- `adrian-rebuild/tools/test-fails-before.mjs`: "D-216 (3): a changed test file's process ends by itself, not by a
  forced exit, so its reports all reach the run": its file fails at `HEAD` on purpose and starts a timer of 1000 ms
  that writes a probe; the test asserts the tool's exit 0 and the probe. The Polish summary names it.
- `adrian-rebuild/tools/gate.mjs`: the comment on the tools' run says that the test timeout fails a hanging test by
  name, that a handle it leaves open still holds its file's process and so the gate (R-158, fact 3), why the tests end
  their own handles, and why there is no `--test-force-exit`. No code change.

## Fails before

AC-2, the test first, with `fails-before.mjs` still `c3b6d58`'s: `node --test --test-name-pattern='D-216'
adrian-rebuild/tools/test-fails-before.mjs` → exit 1 in each of three runs; the one failure each time is the new test,
"AssertionError [ERR_ASSERTION]: the file's process was ended before its timer ran", `false !== true` (159 ms): the
tool exited 0 (its fixture fails at `HEAD` on purpose), and the forced exit ended the file's process before the timer.

## Proof

- AC-1: `node --test adrian-rebuild/tools/test-fails-before.mjs` → exit 0, tests 13, pass 13 (2.5 s).
- AC-3: `git grep -n -e '--test-force-exit"' -- adrian-rebuild/tools/fails-before.mjs` → exit 1, no output.
- AC-4: the gate's tools' run, `node --test --test-timeout=180000` on the 23 `adrian-rebuild/tools/test-*.mjs` in the
  gate's environment (`gateEnv`, no `NODE_TEST_CONTEXT`) → exit 0, tests 689, pass 689 (26.5 s).
- AC-5: `npx biome check --error-on-warnings adrian-rebuild/tools` → exit 0, "Checked 36 files … No fixes applied.";
  `node adrian-rebuild/tools/check.mjs` → exit 0, 0 errors.
- The product's files are unchanged, so `npm run check` is not part of this proof (ticket AC-4).

## Deviations from the ticket

None.

## Open points

None.

## Unmeasured

None: a tool's flags and a comment, checked by their test here.
