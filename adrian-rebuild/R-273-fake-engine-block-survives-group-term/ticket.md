<!-- PL: Ticket R-273 (etap 9, poprawka a1.0.1, D-291): drugi przebieg CI na runnerze GitHuba (po R-272) padł na
jednym teście z 4654: `block` fake engine'a tworzy FIFO synchronicznym `mkfifo` w grupie procesów silnika, więc TERM
wrappera do tej grupy zabija `mkfifo`, wywołanie rzuca wyjątek, a silnik kończy się bez zdarzenia `sigterm` (znalezisko
A-124). Zmiana: `mkfifo` biegnie we własnej grupie procesów i silnik na nie czeka asynchronicznie, z testem, który pada
przed zmianą; dowodem końcowym jest zielony przebieg na runnerze przed ruchem `main`. Stan: napisany 20.12 przez
`limen-rebuild-134`, gotowy. -->

# R-273 The fake engine's block survives a TERM to its process group
Vision: V-9

## Problem

- A-124 (medium, `audit.md`; Decision: "fix — R-273 (D-291)"): the run of the check on GitHub's runner for R-272's
  commit (`50642560459`, the push of `0135af04`) ended `failure` at `npm run check` after 37 min 18 s: tests 4654, pass
  4644, fail 1, skipped 9. The one failure: "T-05: once a worker's limen ask has returned, the job ends needs-decision
  while its next call is pending" (`test/cli/ask.test.ts:264`), whose last field, `events.includes("sigterm")`, was
  `false`.
- Its log: "question Q-001 asked; TERM sent to process group 7390", then the fake engine's own crash: `Error: Command
  failed: mkfifo …/fake-gate` with `signal: 'SIGTERM'`, `at block (test/fake-engine.mjs:838:3)`, called from the script
  loop's `block` (`test/fake-engine.mjs:1001`), "Node.js v24.24.0".
- The code: `block` (`test/fake-engine.mjs:835-848`) makes its FIFO with `execFileSync("mkfifo", [gate])`; the wrapper
  sends its TERM to the engine's whole process group once the ask has returned; a TERM that comes while `mkfifo` runs
  kills that child, `execFileSync` throws, and the engine ends on the uncaught failure before its `SIGTERM` handler
  (`test/fake-engine.mjs:163-182`) records `sigterm` and exits 143. `block` stands for the model's next call (the test's
  comment, `test/cli/ask.test.ts:261-263`), which spawns no child in Pi, so this child is the fake engine's alone.
- Shown by a probe (Node 26.13.1, the session's scratchpad): a process that handles `SIGTERM` as the fake engine does
  and runs a synchronous child when a TERM reaches its process group exits 1 with "Command failed" and no `sigterm`
  line; the same child spawned in a process group of its own and awaited lets the handler print `sigterm` and exit 143.
- Measured, not rerun for a green result (D-029, z. 17): the test alone on the laptop, 20 runs, none failing; the
  runner, slower, hit the window.
- D-291 (settled by `limen-rebuild-134` under D-183 and D-186 by D-133's method, as D-287 and D-288 were): the fix
  before `main` moves, then a green run of the check on GitHub's runner for this ticket's commit; a failure of a test
  there goes to Adrian (z. 1).
- T-31 (`taste.md`): no test sleeps or retries; z. 17: a flaky test is a finding.

## Change

1. `test/fake-engine.mjs`: `block` makes its FIFO with `mkfifo` spawned in a process group of its own (`detached`)
   and awaited, failing as before when `mkfifo` does not exit 0; so a TERM to the engine's group reaches only the
   engine, whose handler records `sigterm` and exits 143. A comment names A-124. The other children of the fake engine
   (`commit`'s git, `credential`, `limen`) stand for an agent's tool calls, whose children a TERM to the group reaches
   in Pi too, and stay as they are.
2. `test/fake-engine.test.ts`: a test written first and failing at the start commit: the fake engine, started in a
   process group of its own with a script whose only line is `block`, finds on its `PATH` a `mkfifo` that sends a TERM
   to the engine's process group and then makes the FIFO; the engine exits 143 and its events hold `sigterm` (at the
   start commit: exit 1 with no `sigterm`).

## Out of scope

- The wrapper's TERM to the engine's process group, and every code of `src/`: Pi's real next call spawns no child.
- The fake engine's tool-call children (`commit`, `credential`, `limen`).
- `test/cli/ask.test.ts`: the failing test is unchanged; it passes once `block` survives the TERM.

## Acceptance

- AC-1: `node --test test/fake-engine.test.ts` → exit 0.
- AC-2: `node --test test/cli/ask.test.ts` → exit 0.
- AC-3: `npx tsc --noEmit` → exit 0.
- AC-4: `npx biome check --error-on-warnings test` → exit 0.
- AC-5 (judgment): the test of Change 2 fails at the start commit (the implementer's in-tree run, D-276 (4), since
  `fails-before.mjs` copies every changed file of `test/`, `test/fake-engine.mjs` included, over HEAD) and passes after;
  only `block`'s FIFO creation changes in the fake engine; no test of this ticket sleeps or retries (T-31).

## Migration

None: the tests' fake engine.

## Risk

- A `mkfifo` that never exits would keep `block` waiting; it is the system's `mkfifo` on a local folder, as before.
- The final proof, a green run on GitHub's runner, can only come after the commit; a failure there is a third failure
  of the same step, which goes to Adrian (z. 1).

## Rollback

`git revert $(git log --format=%H --grep='^R-273:' adrian-rebuild --)`.

## Decisions
