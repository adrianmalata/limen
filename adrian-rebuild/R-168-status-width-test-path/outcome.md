<!-- PL: Wynik R-168 (A-100, D-225), szkic implementera z 6.12. Test T-10 szerokości otwartego pytania w `limen status`
uruchamia teraz status z systemctl, który mówi, że timer alertów jest aktywny, więc wyjście nie ma podpowiedzi
instalacji alertów ze ścieżką pakietu, a test dalej sprawdza osiem linii pytania i szerokość każdej linii. Przyczyną
porażek w `fails-before.mjs` była długość ścieżki kopii repo, nie obciążenie; `src/` się nie zmienia. Bramka
zielona, `fails-before.mjs` na zmienionym pliku daje 49 z 49 w kopii pod długą ścieżką, recenzja PASS. Stan: zamknięty
6.12 przez `limen-rebuild-83`. -->

# R-168 outcome: the T-10 width test of `limen status` holds at any checkout path

## Done

1. `test/cli/status.test.ts`, "T-10: every line of an open question in limen status is at most 100 characters, a word
   of 150 characters cut across lines" (`:471`), Change 1: it runs `limen status` with
   `{ env: { PATH: pathWithAlerts(p, "active", "inactive") } }` (`:485`), the systemctl of the A-066 tests that says
   `active` for `is-active limen-alerts.timer` and passes every other call to the plant's own. So the output holds no
   alerts' install hint, the one line whose width is 52 characters plus the package root's (ticket fact 2). The
   assertion is unchanged: the run's exit code, the URL's 150 characters, the open question's eight lines, and no line
   over 100 characters in the whole output.
2. The comment above the test gains the reason (`:468`–`:470`): the hint holds the package root, so its width depends
   on where the repository is checked out (A-100), and every test that checks each line of a plant's status needs the
   same (the ticket's Risk). `pathWithAlerts` is a function declaration below the test (`:613`), so it is in scope.
3. Change 2: no change of `src/`.

No `git rm` or `git mv` was used; the index is untouched. New untracked file: this one.

## Proof

The implementer's runs (D-161 (a): the scope's tests, `tsc`, `check.mjs`, Biome; not the gate):

- Before (the main session's reproduction at `d2bbdaaf`, `node_modules/.rebuild-review/R-168.repro`): `node
  adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-168.repro test/cli/status.test.ts` → exit
  0 ("fail at HEAD"): tests 49, pass 48, fail 1, this test in 816 ms; its last assertion found one line over 100
  characters, the alerts' hint at the copy's path in the gate's private `TMPDIR`:
  ```
  +   [
  +     '    node /home/<user>/.cache/limen-rebuild-gate/fails-before-IVlzMR/seat/alerts.ts install --account <account>'
  +   ]
  -   []
  ```
- AC-1: `node --test test/cli/status.test.ts` → exit 0, tests 49, pass 49, fail 0 (57.3 s); the changed test passes in
  837 ms.
- AC-5, the output without and with the change's PATH: a scratch script outside the repository (in the operating
  system's temporary directory) built the test's plant and question, and ran `limen status` with the plant's default
  PATH and with the same systemctl `pathWithAlerts(p, "active", "inactive")` writes. Default PATH: exit 0, one line
  names the checkout, `    node /home/<user>/limen/seat/alerts.ts install --account <account>` (76 characters, so
  the width check passes in the checkout by the checkout's length alone). The change's PATH: exit 0, no line names the
  checkout. The widest line is 100 characters in both runs (the question's cut URL).
- `npx tsc --noEmit` → exit 0, no output.
- AC-4: `npx biome check --error-on-warnings test/cli/status.test.ts` → exit 0, "Checked 1 file … No fixes applied.";
  `node adrian-rebuild/tools/check.mjs` → exit 0, "… PL summaries: 679 files; ticket folders: 145; changes: 143
  entries; 0 errors" (with this file in place); `npx biome check --error-on-warnings adrian-rebuild` → exit 0, "Checked
  44 files … No fixes applied.".
The main session's runs:

- AC-3: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-168.gate` → exit 0 (3109/3109, tools
  745/745).
- AC-2: see `## Fails before`.
- Review round 1: PASS, no findings (`review.md`).

## Fails before

The change is no change of mechanism (ticket Decision (3)), so `fails-before.mjs` is expected to exit 1 on the changed
file; the before is the reproduction of `## Proof` (`R-168.repro`, exit 0, this test failed at the copy's path).

`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-168.fails test/cli/status.test.ts`
→ exit 1, the copy at the gate's long path:

```
✔ T-10: every line of an open question in limen status is at most 100 characters, a word of 150 characters cut across lines (2045.721817ms)
ℹ tests 49
ℹ pass 49
ℹ fail 0
fails-before: test/cli/status.test.ts pass at HEAD, so they do not show the change
fails-before: exit 1
```

## Deviations from the ticket

None.

## Open points

1. The other status tests that run with the plant's default PATH still print the alerts' hint (the ticket's Out of
   scope); none of them checks the width of every line, so none depends on the checkout's path. A future test that
   checks every line meets the hint; the comment above this test names it (the ticket's Risk).

## Unmeasured

Nothing: the change is one test's environment, and its effect is measured by AC-1 here and AC-2 at the gate's long
path.
