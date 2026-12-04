<!-- PL: Wynik zmiany bramki według D-213: `gate.mjs` po `npm run check` uruchamia `node --test` na
`adrian-rebuild/tools/test-*.mjs` z limitami czasu produktu, bez `NODE_TEST_CONTEXT`, z kodem pierwszej porażki;
brak testów jest porażką; `gate-time.mjs` liczy testy produktu i narzędzi osobno. Testy najpierw (5 z 19 padało
przed zmianą). Flaga `--test-force-exit` raz obcięła bieg do 69 z 98 testów przy kodzie 0, więc biegu narzędzi nie ma;
ta sama flaga w `npm run check` produktu jest punktem otwartym 3. Punkty 1–2: wspólne usuwanie `NODE_TEST_CONTEXT`
i `test-pre-push.sh`. -->

# Outcome: the gate also runs the tests of `adrian-rebuild/tools/`

## Done

- `adrian-rebuild/tools/gate.mjs`: after `npm run check`, whatever its code, the line `gate: the tests of
  adrian-rebuild/tools (D-213)` and `node --test --test-timeout=180000` (no `--test-force-exit`, F7) on the sorted
  `adrian-rebuild/tools/test-*.mjs`, in the same environment, cwd and stdio; both runs start without
  `NODE_TEST_CONTEXT`; the exit code is the first failure's, then the ignored-file check as before; a missing folder or
  one with no test file is a line and exit 1.
- `adrian-rebuild/tools/gate-env.mjs`: `TOOLS_LINE`, that line, which `gate.mjs` prints and `gate-time.mjs` splits at.
- `adrian-rebuild/tools/gate-time.mjs`: `- Tests:` holds the counts before `TOOLS_LINE`, `- Tool tests:` those after
  it (F8), so M-10 keeps the product's counts.
- `adrian-rebuild/tools/test-gate.mjs`: a steered tools test in each fixture and eight D-213 tests (`review.md` →
  F1–F4, F9); `adrian-rebuild/tools/test-gate-time.mjs`: one test of the split.

## Fails before

At `32beef1`'s `gate.mjs` with the first five D-213 tests (`fails-before.mjs` takes only `*.test.*` files, review note
8): `node --test adrian-rebuild/tools/test-gate.mjs` → exit 1, tests 19, pass 14, fail 5, each a D-213 test:
"a failing test of adrian-rebuild/tools fails a gate whose check passes", "a failing check's code wins over a failing
tools test, and the tools' tests still run", "with --out, the tools' output follows the check's, after the gate's line
that names them", "no test file in adrian-rebuild/tools fails the gate, naming the folder", "a new ignored file that
a tools test leaves is named". With the change but without the removal of `NODE_TEST_CONTEXT`, four still failed, Node
saying "node:test run() is being called recursively within a test file. skipping running files." (`ticket.md` →
Decision 2). F1–F4 split and added tests after the review; of them, "a failing check's code wins over a failing tools
test" is a guard that held before (its comment says so). The other three fail at `32beef1`'s `gate.mjs`, which never
reads `adrian-rebuild/tools/` (read from the code, round 2's note 3): "the tools' tests run after a failed check" finds
no tools' line in the `--out` file, "a gate started inside a test run still runs the tools' tests" and "an
adrian-rebuild/tools with no test-*.mjs fails the gate" get exit 0 where 1 is expected. The test of `gate-time.mjs`
(F8) imports `TOOLS_LINE`, which `gate-env.mjs` lacks at `32beef1`, and that `gate-time.mjs` writes no `- Tool tests:`
line.

## Proof

- AC-1: `node --test adrian-rebuild/tools/test-gate.mjs adrian-rebuild/tools/test-gate-time.mjs` → exit 0 (tests 27,
  pass 27), after F10.
- AC-2: `npx biome check --error-on-warnings adrian-rebuild/tools` → exit 0 ("Checked 36 files"); `node
  adrian-rebuild/tools/check.mjs` → exit 0 (0 errors), after F10.
- AC-3: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/gate-tools-3.gate` → exit 0 after F9:
  `npm run check` tests 2699, pass 2699 (618 s), then `gate: the tests of adrian-rebuild/tools (D-213)`, then tests
  688, pass 688 (26 s), `gate: exit 0`. The two earlier runs (`gate-tools.gate`, `gate-tools-2.gate`) in
  `review.md`; the second counted 671 tools' tests under `--test-force-exit` (F7).
- AC-4 (judgment): the review's answer, rounds 1–3.

## Deviations

- `NODE_TEST_CONTEXT` (`ticket.md` → Decision 2), the test timeout (F6, F7) and the split of `gate-time.mjs`'s counts
  (F8) are not in D-213's text; the first two keep a tools' run from passing or hanging without a named test, the
  third keeps M-10's record right.

## Open points

1. T-25 (review note 7): `gate.mjs` and `fails-before.mjs` each remove `NODE_TEST_CONTEXT`; `gate-env.mjs` is the
   shared place for the gate's environment, so a later `Tools:` change can move the removal there.
2. Review note 9: `adrian-rebuild/tools/test-pre-push.sh` (stage 0's hook test) is no `test-*.mjs`, so the gate does
   not run it; D-213 names the pattern, and the hook does not import product modules, which is D-213's reason.
3. F7, a risk to the product gate: `package.json`'s `check` (and `fails-before.mjs`) run `node --test` with
   `--test-force-exit`, which in this session cut `test-decision-guard.mjs` to 69 of 98 tests in one of four runs with
   every test passing and exit 0. The product check counted 2699 in each of the two gates here, so no loss was seen
   there, but nothing guards it; a fix ticket (D-186) would make a run whose test count falls short fail, or drop the
   flag and find what keeps a run open.
4. Review round 3, note 3: the `--out` file's last `ℹ tests` block is now the tools' run; a session that copies the
   gate's counts into `changes.md` or `outcome.md` takes the block before `gate: the tests of adrian-rebuild/tools
   (D-213)` (`gate-time.mjs` does so in code).
5. Review round 3, note 4: `gate-time.mjs` reads the gate's stdout and stderr as they arrive, so its split rests on
   `npm run check` ending before the gate prints the tools line on stderr, which it does, since the gate waits for it.
