<!-- PL: Wynik R-243 (15.12, szkic implementera): dziewięć testów z `s4-steering` przeszło do plików swoich podmiotów
(`cli/init`, `hook/communication`, `hook/steering`, `cli/continue`), każdy z własną rośliną i własnym przebiegiem, więc
żaden nie czyta już zmiennej pliku ustawionej przez inny test (N1). Wspólne przygotowanie, czyli wytyczne projektu z
markerami i jedna sesja koordynatora uruchomiona do końca, stoi raz w `test/plant.ts`, a plik s4 zniknął przez
`git rm` i z list UNPLACED i NUMBERED. Każdy z dziewięciu testów przechodzi uruchomiony sam (1 test, 1 pass), a przed
zmianą dwa z nich padały tak uruchomione. Stan: zrobione; bramka zielona, recenzja PASS w rundzie 1. -->

# R-243 outcome

## What was done

1. **The ratchets** (Change 4, `test/structure.test.ts`, changed first). `test/s4-steering.test.ts` leaves `UNPLACED`
   and `NUMBERED`; the doc comment of `UNPLACED` now says that R-244 and R-245 bring it to zero.
2. **The shared setup** (Change 3, Decision 2, `test/plant.ts`):
   - `GUIDANCE`: the texts a test of a project's guidance counts in a model's view. The four project markers lose
     their `-s4` suffix (`style-marker`, `register-marker`, `vision-marker`, `board-body-marker`); the capability
     frame and cue (s4's `FRAME`, `CUE`, read from `templates/capability.md` as before) and the package register's
     sentence (s4's `PACKAGED`) stand beside them, since `cli/init` and `hook/communication` both count them.
   - `commitGuidance(p, files = {})`: s4's `before` without the extension files. It writes the styleguide, the
     register, the vision and the board with their markers, plus `files`, commits them and republishes (R-133).
   - `runCoordinator(p, extensions = [])`: s4's coordinator run of `:94`. It writes `coord/task.md` (`say hi`) in the
     plant's folder, runs the fake engine with `coordinatorHooks()` and then `extensions`, and returns the folder. It
     throws when the engine exits with another code than 0 or runs past `WAIT_MS` (120 s).
   - `firstView(dir)` and `occurrences(text, part)`: s4's `firstView` and `count`, which both files need (T-25 (2)).
   - The file's opening paragraph names `commitGuidance` and `runCoordinator`.
3. **The moves** (Change 1, Decision 1), each test with its name, its comment and its assertions, on a plant of its own
   that `t.after` removes (Change 2):
   - `:94` → `test/cli/init.test.ts`, after the R-130 test of `.pi/extensions`. It calls `commitGuidance` with the
     old hook copy (`OLD_HOOK_COPY`, built from `COMMUNICATION_HOOK`), runs `limen init`, then `runCoordinator` with
     what `.pi/extensions` still holds.
   - `:126`, `:131`, `:229` and `:238` → the end of `test/hook/communication.test.ts`. `guidedCoordinator(t)` gives
     the first two a plant with the guidance and a coordinator run of their own; `guidedWorker(t)` gives the last two
     a plant with the guidance and a worker job on `say hi`, waited for with `waitJob` until `done`. s4's `DIGEST` is
     `GUIDED_DIGEST`, since the file has a function `digest`.
   - `:152`, `:174` and `:205` → the end of `test/hook/steering.test.ts`, with `asCoordinator(p)` and `steers(dir)`.
     `:152` spawns `block` with `--detached` only; its job is `id`, no longer the file's `parent`.
   - `:247` → `test/cli/continue.test.ts`, before the `GROUP_EXTENSIONS_PARENT` test. It writes `first.ts` and
     `second.ts` (mode `0o644`, R-128) in its plant's folder, makes its parent with the file's
     `spawned(["--detached", "--extension", first, "--priority", "3"])` (`say first`, ended `done`), and keeps s4's
     `argv` and `extensions` readers as closures over its plant.
4. **The openings** (Change 5, D-270 (2) (a)), one line each:
   - `test/cli/init.test.ts` (4 lines before): "`limen init`: its requirements check, the files it writes, keeps and
     removes, and its hook on main." (102 characters).
   - `test/hook/steering.test.ts` (4 lines before): "hook/steering.ts: when and how a job's steers reach its model, which
     entries it rejects, and what it logs." (109 characters).
   - `test/cli/continue.test.ts` (9 lines before): "`limen continue`: what a continuation takes over from its parent,
     what it builds anew, and when it refuses." (110 characters).
   - `test/hook/communication.test.ts` already opened with one line, and it stays as it was.
5. **The s4 file** (Change 4): `git rm test/s4-steering.test.ts`, the only staged change.

## Proof

Run from the repository root on the working tree. Per D-161 (a), the main session runs the full gate. "Gate env" is the
private `TMPDIR` that `adrian-rebuild/tools/gate-env.mjs` gives the gate, set by a runner in the session's scratch
folder outside the repository.

| Command | Exit | Result |
| --- | --- | --- |
| `node --test --test-name-pattern='^T-29: ' test/structure.test.ts` (after Change 4, before the move; gate env) | 1 | 3 tests, 1 pass, 2 fail (see below) |
| AC-1: `node --test test/hook/steering.test.ts` (gate env) | 0 | 28 tests, 28 pass, 10.3 s |
| AC-1 again in the plain environment | 0 | 28 tests, 28 pass, 12.0 s |
| AC-2: `node --test test/hook/communication.test.ts` (gate env) | 0 | 111 tests, 111 pass, 9.6 s |
| AC-2 again in the plain environment | 0 | 111 tests, 111 pass, 10.8 s |
| AC-3: `node --test test/cli/init.test.ts test/cli/continue.test.ts test/structure.test.ts test/plant.test.ts` (gate env) | 0 | 196 tests, 196 pass, 260.9 s; the three T-29 scans pass |
| `node --test test/registry.test.ts test/limit-registry.test.ts` (gate env; T-28's scans of test names) | 0 | 55 tests, 55 pass |
| AC-4: `git ls-files --error-unmatch test/s4-steering.test.ts` | 1 | "did not match any file(s) known to git" |
| AC-5: `git grep -n -e 's4-steering' -e 'marker-s4' -- <the six files of AC-5>` | 1 | no line |
| AC-6: `npx tsc --noEmit` | 0 | no output |
| AC-7: `npx biome check --error-on-warnings <the six files of AC-7>` | 0 | 6 files, no fixes |
| AC-8: the nine runs below (gate env) | 0 each | 1 test, 1 pass each |
| `node adrian-rebuild/tools/check.mjs` | 0 | `0 errors` |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | no fixes |

### Failing before the change

The ratchets were changed first, before any test moved:

```
node --test --test-name-pattern='^T-29: ' test/structure.test.ts      (gate env)
exit 1 · tests 3 · pass 1 · fail 2
✖ T-29: every test file sits at its subject, except the listed ones
  +   'test/s4-steering.test.ts',     (actual has it; UNPLACED does not)
✖ T-29: no test file is named s<N>- or u<N>-, except the listed ones
  +   'test/s4-steering.test.ts',     (actual has it; NUMBERED does not)
✔ T-29: a test name holds at most one identifier, except the listed ones
```

N1 at `HEAD`, the second test of a pair run alone in the s4 file (gate env; the plant's path shortened):

```
node --test --test-name-pattern="^A-037: a coordinator's first model call ends with the board digest" test/s4-steering.test.ts
exit 1 · tests 1 · pass 0 · fail 1
✖ A-037: a coordinator's first model call ends with the board digest, right after the turn cue
  AssertionError [ERR_ASSERTION]: false !== true    at test/s4-steering.test.ts:128:9   (coord is "")

node --test --test-name-pattern="^continue resumes the parent's session, linked" test/s4-steering.test.ts
exit 1 · tests 1 · pass 0 · fail 1
✖ continue resumes the parent's session, linked, with its extensions or a replacement
  Error: ENOENT: no such file or directory, open '…/limen-plant-…/repo/.limen/jobs/session/fake.jsonl'
      at test/s4-steering.test.ts:249:21   (parent is "")
```

The moved tests pass at `HEAD` in the s4 file run whole (9 tests, 9 pass, 13.2 s, run from a copy of `HEAD` outside
the repository), by design: they check what they checked.

### AC-8: each moved test alone

`node --test --test-name-pattern='^<name>$' <file>` (gate env), with the time each takes in its file's whole run:

| File | Test | Tests | Pass | Time in the file's run |
| --- | --- | --- | --- | --- |
| `test/cli/init.test.ts` | a second init removes old hook copies, so a coordinator's model gets each guidance source once, the package's register and not the project's | 1 | 1 | 3.0 s |
| `test/hook/communication.test.ts` | A-037: a coordinator's first model call ends with the board digest, right after the turn cue | 1 | 1 | 1.0 s |
| `test/hook/communication.test.ts` | A-086: the system prompt a coordinator's hooks return holds none of the guidance sources | 1 | 1 | 1.1 s |
| `test/hook/steering.test.ts` | a running worker gets each coordinator steer once, in order, as a coordinator correction; an ended one refuses a late steer and writes nothing | 1 | 1 | 3.6 s |
| `test/hook/steering.test.ts` | an inbox entry without a valid envelope never reaches a running worker's model: it moves to steer/rejected with a log line, and the next steer arrives | 1 | 1 | 2.9 s |
| `test/hook/steering.test.ts` | a steer sent while a worker works reaches its model at the end of its next tool result, with no message | 1 | 1 | 2.8 s |
| `test/hook/communication.test.ts` | a worker's first model call carries the package's register, styleguide, frame and cue once, a vision pointer, and no board body | 1 | 1 | 2.5 s |
| `test/hook/communication.test.ts` | A-086: the system prompt a worker's hooks return holds none of its guidance sources | 1 | 1 | 2.5 s |
| `test/cli/continue.test.ts` | continue resumes the parent's session, linked, with its extensions or a replacement | 1 | 1 | 6.6 s |

The nine take 25.9 s in all, in four files that the gate runs side by side; the s4 file took 13.2 s for them.

AC-8 (judgment), evidence: a script read every test of the s4 file at `HEAD` and the test of the same name in its new
file, and listed the lines that differ. All nine are there by name. The differences are the setup lines (a plant and
its cleanup, `commitGuidance`, `runCoordinator`, `guidedCoordinator`, `guidedWorker`, `spawned`, the extension files),
the job's name `id` for the file's `parent` in `:152`, `asCoordinator(p)` for `asCoordinator(t)`, the marker names
(`GUIDANCE.style` or a destructured `style` for `STYLE`, and so on), `occurrences` for `count`, `GUIDED_DIGEST` for
`DIGEST`, and the lines of Deviation 2. No moved test reads a value another test sets: the four target files declare no
file-level `let` (`grep -n '^let '` finds none), and every folder, job and file a moved test reads, it makes itself.

## Deviations from the ticket

1. **`asCoordinator` stays in `test/hook/steering.test.ts` (Decision 2) but no longer removes the registration after
   the test.** It took `t` only so that "the later tests' jobs are created as before" on the shared plant. Each test
   now has its own plant, whose cleanup removes `.limen/coordinator.json` with the plant, so it takes the plant and
   only registers this process.
2. **The exit check of `:94`'s coordinator run is `runCoordinator`'s throw.** s4 awaited the engine's `exit` event
   with no bound and asserted the code 0 (`assert.equal(await promise, 0)`). Change 3 puts the run in `test/plant.ts`,
   where it is a `spawnSync` bounded by `WAIT_MS`, as `waitJob` runs its waiter, and it throws on another code than 0
   or a timeout. It is none of the four waits the run notes name (`until`, `within`, `release`, `waitJob`), and it is
   no `setTimeout`, delay or poll loop: the test process blocks until the engine exits, as it does for every `limen`
   it runs (Open point 1).
3. **The workers of `:229`, `:238` and `:247` run other scripts.** s4's `:229` and `:238` read the job of `:152`, which
   ran `block`, two steers and a release. Their own worker runs `say hi`; `:247`'s parent runs `say first` through
   the file's `spawned`. Both assert only what the job's first model call, its system prompt, its transcript and its
   argv hold, and in s4 the steers reached the engine only after the first call.
4. **More than the ticket's setup moved into `test/plant.ts`.** Change 3 names the guidance and the coordinator run;
   the frame, the cue and the packaged sentence (in `GUIDANCE`), `firstView` and `occurrences` came along, since
   `cli/init` and `hook/communication` both need them (Decision 2's rule, T-25 (2)).

## Open points

1. **`runCoordinator`'s bound.** Like `waitJob` and `sleptOnce` (R-242 Open point 2), it blocks in `spawnSync` with
   `timeout: WAIT_MS`; R-246's scan of waiting decides whether that counts.
2. **The opening of `test/hook/communication.test.ts`** names neither the board digest nor the footer, which its tests
   asserted before this ticket too; the moved tests add the system prompt's absence of guidance. Its one line was left
   as it was.
3. **`:152` still asserts two mechanisms**, the delivery and the late refusal of `limen steer`; the split is R-248's
   (Out of scope).
4. **For `fails-before.mjs`**: with `test/structure.test.ts`, the two T-29 scans fail at `HEAD`. The moved tests pass
   at `HEAD` by design.

## Measurement

No change of this ticket is unmeasured: every criterion is a command run above, and the gate measures the tests. No
metric of `plan.md` → `## Measurement` concerns test files.

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-243.fails
test/structure.test.ts` (2026-12-15) → exit 0: "test/structure.test.ts fail at HEAD (exit 1)"; at `8a8359f9` 94 tests,
92 pass, 2 fail, the two T-29 scans ("every test file sits at its subject, except the listed ones" and "no test file is
named s<N>- or u<N>-, except the listed ones"), since `test/s4-steering.test.ts` still stands there. The moved tests
pass at HEAD by design; N1's failure of a paired test run alone at HEAD is in `## Proof`. The main session's gate,
`node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-243.gate` → exit 0 (4291/4291, tools
872/872).

## Review

Round 1: PASS with five notes (`review.md`): note 1, two functions named `occurrences` in `test/`, goes to R-246's notes
in `plan.md` → `## Tickets` (D-092), with this outcome's Open point 1; notes 2–5 unchanged, with reasons.
