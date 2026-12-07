<!-- PL: Wynik zmiany narzędzi (forma D-105, zamknięty 7.12, recenzja PASS) po jednorazowym błędzie testu „a copy that cannot be made is removed…”
w bramce R-171: polecenia gita w kopii HEAD robionej przez `fails-before.mjs` idą z `-c maintenance.auto=false -c
gc.auto=0`, więc żadna odłączona konserwacja gita nie pisze w kopii, a jej usuwanie ponawia się do 5 razy co 100 ms
przy błędach przejściowych. Dowód: nowy test z shimem gita na PATH pada na narzędziu z `9ce59e73` (3 z 3) i przechodzi
po zmianie (14/14 w 4 biegach); Biome, tsc i check.mjs z kodem 0. Stan: szkic dla sesji głównej, przed recenzją. -->

# Outcome: fails-before.mjs leaves no copy behind under load

## Done

- `adrian-rebuild/tools/fails-before.mjs`: a constant `NO_MAINTENANCE = ["-c", "maintenance.auto=false", "-c",
  "gc.auto=0"]` beside `IDENTITY`, with a comment that says why (a detached `git maintenance run --auto` started by
  `git commit` outlives the call and could write in the copy's `.git` while the tool removes it); `fillWithHead` passes
  it to its three git calls in the copy (`init`, `add`, `commit`). The copy's removal in the `finally` is
  `rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })`, with a comment that says why
  (fact 3: without retries a transient `EBUSY`, `EMFILE`, `ENFILE`, `ENOTEMPTY` or `EPERM` throws at once, leaves the
  copy and replaces the tool's own outcome). The Polish summary says both; it was also folded from six sentences to
  five, with no fact dropped.
- `adrian-rebuild/tools/test-fails-before.mjs`: new test "the git calls in the copy turn automatic maintenance off, so
  no Git process writes there while it is removed". It puts a `git` shim first on `PATH` (in its own temporary folder,
  removed by an `after` hook) that appends its argument count and arguments, each ended by NUL, to a log and then
  `exec`s the real git found by `command -v git`. It runs the tool on a fixture test that fails at `HEAD`, asserts exit
  0, takes the calls whose `-C` folder lies in the gate's private TMPDIR under `fails-before-`, asserts that their
  subcommands are exactly `init`, `add`, `commit` (so the test cannot pass with no call recorded), and that each carries
  `-c maintenance.auto=false` and `-c gc.auto=0` before its subcommand. The Polish summary names it.
- Fact 2 observed on the laptop (git 2.56.1), in a fresh repository in a temporary folder with
  `GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1`: `GIT_TRACE=1 git -c user.name=… -c user.email=… commit` traces
  `run_command: git maintenance run --auto --quiet --detach`; the same commit with `-c maintenance.auto=false -c
  gc.auto=0` traces no `maint` line (`grep -ci maint` → 0). The detached process starts from Git's exec path, not from
  `PATH`, so a shim cannot see it; the test therefore checks the arguments of the tool's calls.

## Fails before

AC-2, by the method by hand: `git archive --format=tar 9ce59e73` unpacked into a temporary folder outside the
repository, the new `adrian-rebuild/tools/test-fails-before.mjs` copied over it (`cmp` showed `fails-before.mjs` there
identical to the working tree's before the change), then, in that folder:

- `node --test adrian-rebuild/tools/test-fails-before.mjs` → exit 1; tests 14, pass 13, fail 1. The one failure is the
  new test (`test-fails-before.mjs:156`):

  ```
  ✖ the git calls in the copy turn automatic maintenance off, so no Git process writes there while it is removed
    AssertionError [ERR_ASSERTION]: git -C <fixture>/.cache-maintenance/limen-rebuild-gate/fails-before-jM7D9w init -q runs without -c maintenance.auto=false
      actual: false, expected: true
  ```

  The assertion on the subcommands (`init`, `add`, `commit`) passed, so the shim recorded the tool's calls and the
  failure is the missing setting, the expected reason. The other 13 tests passed.
- `node --test --test-name-pattern='automatic maintenance' adrian-rebuild/tools/test-fails-before.mjs`, twice more →
  exit 1 each; tests 1, pass 0, fail 1, the same assertion on `init -q`.

## Proof

Run from the repository root after the change (D-161 (a): the full gate is not run here):

- AC-1: `node --test adrian-rebuild/tools/test-fails-before.mjs` → exit 0; tests 14, pass 14, fail 0 (2.4 s); three
  more runs → exit 0, 14 of 14 each. No `fails-before-*` folder was left in the temporary folder after the four runs
  (0 before, 0 after).
- AC-3: `npx biome check --error-on-warnings adrian-rebuild/tools/fails-before.mjs
  adrian-rebuild/tools/test-fails-before.mjs` → exit 0, "Checked 2 files … No fixes applied."; `node
  adrian-rebuild/tools/check.mjs` → exit 0.
- `npx tsc --noEmit` → exit 0.
- AC-4 (judgment): the 13 earlier tests of the tool pass unchanged, so its exit codes, verdict lines, `--out` file and
  the removal of the copy are as before for every case they cover; the git calls differ only by two `-c` settings,
  and the removal only by its retries.

## Deviations

- The tool's Polish summary was rewritten as five sentences instead of six (the rule is 2–5) while adding the new
  sentence; its content is otherwise unchanged.
- The comments cite `evidence/fails-before-leftover/ticket.md` → Problem as their source, as `decision-guard.mjs` cites
  its evidence ticket, rather than R-171, whose own change is unrelated.

## Open points

- `unmeasured`: whether the change keeps the copy from being left under the gate's load. Fact 4 holds: the cause of
  `fails-before-qBUSw0` is not shown, and no transient error of the removal can be produced here on purpose, so the
  retry has no test of its own. No M-NN of `plan.md` → `## Measurement` covers a tool's test under load; the signal is
  the ticket's Risk: a second failure of this test in a gate is a finding again, read from a run with `TMPDIR` named.

## Main session's runs

- The gate on the tree with this change and R-171's: `node adrian-rebuild/tools/gate.mjs --out
  node_modules/.rebuild-review/R-171.gate` → exit 0 (3165/3165, the tools' tests 798/798, the failed test of the first
  gate among them).
- Review: round 1 `PASS` (`review.md`); note 2 for the next change of `test-fails-before.mjs`: its fixture's commit
  takes the same two settings and its `after` hook the same retries.
