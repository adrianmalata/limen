<!-- PL: Wynik R-273 (20.12, przy 3c29d010, zamknięty na laptopie): `block` fake engine'a tworzy FIFO przez `mkfifo`
uruchomione we własnej grupie procesów (`detached`) i czeka na nie asynchronicznie, więc TERM wrappera do grupy silnika
trafia tylko w silnik, który zapisuje `sigterm` i kończy się kodem 143 (A-124). Nowy test w `test/fake-engine.test.ts`
podstawia na `PATH` silnika `mkfifo`, które samo wysyła TERM do grupy silnika i dopiero potem robi FIFO; przed zmianą
pada (kod 1, brak `sigterm`, ten sam stos co na runnerze), po zmianie przechodzi; bramka sesji głównej zielona,
recenzja PASS w rundzie 1. Zielony przebieg na runnerze GitHuba jest `unmeasured` tutaj i rozstrzyga ruch `main`. -->

# R-273 outcome

## What was done

1. **`block` makes its FIFO in a process group of its own** (`test/fake-engine.mjs`, Change 1): in place of
   `execFileSync("mkfifo", [gate])`, `block` spawns `mkfifo` with `detached: true` and awaits its `exit` with
   `once` of `node:events`. A status other than 0 throws `Command failed: mkfifo <gate> (status …, signal …)`, and a
   spawn `error` (such as a missing `mkfifo`) rejects the same `await`, so the engine still ends on a failed `mkfifo`
   with exit 1, as before. `mkfifo` gets `stdio: ["ignore", "ignore", "inherit"]`: no stdin, no stdout (the engine's
   stdout is the event stream the wrapper parses), and the engine's stderr, where its own error message goes (before,
   `execFileSync` put that message into the thrown error, which reached stderr through the crash). A comment names
   A-124 and the reason: `block` stands for the model's next call, which in Pi starts no child. Nothing else in the
   fake engine changed; `commit`'s git, `credential`, `limen` and `idle` keep their children in the engine's group.
   The call keeps the form `spawn("mkfifo", [gate], …)`, so the T-31 scan still reads `fake-gate` as a FIFO that a
   helper of `test/` makes (`fifoNames`, `test/structure.test.ts`).
2. **The test** (`test/fake-engine.test.ts`, Change 2), written first: "A-124: a TERM to the engine's process group
   while block makes its FIFO reaches the engine, which records sigterm and exits 143". It writes an executable
   `mkfifo` into `bin/` of its temporary folder:

   ```sh
   #!/bin/sh
   kill -s TERM -- "-$PPID"
   PATH="${PATH#*:}" exec mkfifo "$@"
   ```

   The engine starts with `detached: true`, so it leads a process group of its own (as the wrapper starts it), and its
   pid, the script's `$PPID`, names that group. The script sends the TERM first and then runs the system's `mkfifo`
   with `bin/` (the PATH's first entry) dropped. The engine's script is the one line `block`. So the TERM meets
   `block`'s `mkfifo` in every run, with no sleep, retry or poll (T-31). The test asserts `[exit code,
   events.includes("sigterm")]` equals `[143, true]`, with the engine's stderr as the message.
   - At the start commit, the script is in the engine's group, so its own TERM ends it before it makes the FIFO,
     `execFileSync` throws, and the engine exits 1 with no `sigterm`: A-124's crash, deterministic.
   - After the change, the script is in a group of its own, so only the engine gets the TERM; the script makes the
     FIFO and exits 0.
   - No process outlives the test: the engine's stderr is a pipe to the test, and `mkfifo` holds it (Change 1's
     `inherit`), so the test's `await once(engine, "close")` resolves only after both the engine and the script have
     ended. The temporary folder's `rm` is a `t.after`, so it runs after that. The spawn also takes the test's
     `signal` with `killSignal: "SIGKILL"`, so a test that times out kills the engine instead of leaving it to wait
     on its FIFO (a bound through the test's signal, which the T-31 scan allows).

## Proof

From the repository root (D-161 (a): the full gate and `fails-before.mjs` are the main session's):

- AC-1 `node --test test/fake-engine.test.ts` → exit 0; tests 34, pass 34, fail 0.
- AC-2 `node --test test/cli/ask.test.ts` → exit 0; tests 21, pass 21, fail 0 ("T-05: once a worker's limen ask has
  returned, the job ends needs-decision while its next call is pending" among them).
- AC-3 `npx tsc --noEmit` → exit 0.
- AC-4 `npx biome check --error-on-warnings test` → exit 0 ("Checked 224 files").
- The scans that read the changed files of `test/` (T-29 names, T-30 comments, T-31 real waiting):
  `node --test test/structure.test.ts` → exit 0; tests 140, pass 140, fail 0.
- The other test files that run `block` (they write `block` in a script, or wait on `fake-blocked-<n>` or
  `fake-gate`), run as `npm run check` runs tests: `node --test --test-concurrency=4 --test-timeout=180000`
  over `test/cli/{continue,group,land,seat-sweep,show,spawn,status,steer,stop}.test.ts`,
  `test/hook/{group-peer,wake}.test.ts`, `test/job/{criteria-runs,spawning}.test.ts`, `test/registry.test.ts`,
  `test/research/engine-run.test.ts`, `test/runtime/wrapper.test.ts` and `test/test-project.test.ts` → exit 0;
  tests 908, pass 908, fail 0 (17 min 34 s).
- `node adrian-rebuild/tools/check.mjs` → exit 0 ("0 errors").
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0.
- Outside the tree (scratchpad probe, the test's setup with two other scripts in place of `mkfifo`), after the change:
  a script that sends the TERM, then counts to 300,000 in `sh` and only then makes the FIFO: the engine exits 143,
  the FIFO does not exist at the engine's `exit` and exists at its `close`, so `close` waits for the script; a script
  that writes `mkfifo: refused` to stderr and exits 3: the engine exits 1, and its stderr holds `mkfifo: refused` and
  `Error: Command failed: mkfifo …/fake-gate (status 3, signal null)`.

## The test that failed before the change

The run was made in the tree, with the test of Change 2 added and `test/fake-engine.mjs` as at the start commit
`3c29d010` (D-276 (4): `fails-before.mjs` copies every changed file of `test/`, `test/fake-engine.mjs` included, over
HEAD, so it cannot show this failure):

`node --test --test-name-pattern="A-124" test/fake-engine.test.ts` → exit 1; tests 1, pass 0, fail 1:

```text
✖ A-124: a TERM to the engine's process group while block makes its FIFO reaches the engine, which records sigterm and exits 143 (92.755024ms)
  AssertionError [ERR_ASSERTION]: node:internal/errors:999
    const err = new Error(message);
                ^

  Error: Command failed: mkfifo /tmp/limen-fake-term-Wat2Y5/fake-gate
      at genericNodeError (node:internal/errors:999:15)
      at wrappedFn (node:internal/errors:544:14)
      at checkExecSyncError (node:child_process:990:11)
      at execFileSync (node:child_process:1026:15)
      at block (file:///…/test/fake-engine.mjs:838:3)
      at file:///…/test/fake-engine.mjs:1001:9 {
    status: null,
    signal: 'SIGTERM',
    output: [ null, Buffer(0) [Uint8Array] [], Buffer(0) [Uint8Array] [] ],
    pid: 90544,
    stdout: Buffer(0) [Uint8Array] [],
    stderr: Buffer(0) [Uint8Array] []
  }

  Node.js v26.13.1

  + actual - expected

    [
  +   1,
  +   false
  -   143,
  -   true
    ]
```

It is the crash of the runner's log (A-124): the same frames, `block` at line 838 called from line 1001, and
`signal: 'SIGTERM'`. After the change the same command → exit 0; tests 1, pass 1, fail 0.

## Fails before

The main session's run (protocol step 4, D-146 (7)): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-273.fails` → exit 1 at `3c29d010`: tests 34, pass 34, since the tool copies every
changed file of `test/` over HEAD, `test/fake-engine.mjs` with the fix included, so the new test passes in the copy.
The proof that it fails before the change is the implementer's in-tree run above (D-276 (4)), and the reviewer's run in
a copy of HEAD with only the new test file laid over it (`review.md`). The main session's gate at the change:
`node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-273.gate` → exit 0, tests 4655, pass 4655;
tools 874, pass 874 (1664 s); no test file's process lived over 25 minutes (A-122).

## Deviations from the ticket

None. One choice the ticket leaves open: `mkfifo` inherits the engine's stderr rather than having it captured into
the error. Its message still reaches the engine's stderr, and the open pipe makes the engine's `close` wait for
`mkfifo`, which is how the test knows that no process it started still runs.

## Unmeasured

- The green run of the check on GitHub's runner for R-273's commit (D-291: before `main` moves): `unmeasured` here,
  since it runs after the commit and the push. No M-NN of `plan.md` → `## Measurement` names a CI run's result; M-10
  (the gate's run time) is the nearest, as R-272 marked its run.

## Open points

- After the change, when the wrapper's TERM meets `block`'s `mkfifo`, the engine may exit before `mkfifo` does;
  `mkfifo` then finishes alone and makes the FIFO in the job folder. It holds the engine's stderr until it ends, as
  `linger`'s child holds the pipes, and the wrapper's `close` of the engine waits for every holder of its pipes (the
  comment above the `linger` test, `test/runtime/wrapper.test.ts:664-665`), so the wrapper waits for it, which is a
  few milliseconds; the wrapper's tests that run `block` pass (`## Proof`).
- The new test relies on the engine leading its own process group (`-$PPID` names it); the comment above the script
  says so.
