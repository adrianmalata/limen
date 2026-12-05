<!-- PL: Wynik R-161 (A-099, D-218), szkic implementera z nocy 5/6.12. `waitForHandshake` ustala przyczynę (limit albo
koniec wrappera) przed własnym TERM Limena i z niej buduje komunikat błędu i opis porażki joba; trzy testy, dwa padają
przed zmianą. Pięć biegów 22 plików z biegu R-158 i `test/cli/land.test.ts` przy domyślnej współbieżności (11) nie dało
żadnego `WRAPPER_NOT_READY`, więc limit 10 s zostaje (gałąź 3, Decyzja 2); najwolniejszy handshake pod obciążeniem,
liczony od utworzenia rekordu, trwał 6,7 s. W każdym biegu padł jeden test spoza zmiany, znany jako A-100 (R-168).
Bramka sesji głównej 2997/2997 i `fails-before` zaliczone; recenzja rundy 1 PASS; ticket zamknięty. -->

# R-161 outcome: a spawn's wait for the wrapper's handshake names its cause

## Cause

Change 3's branch: **no run fails** (the third). In 5 runs of the 22 test files of R-158's `fails-before.mjs` run and
`test/cli/land.test.ts`, with Change 2 in place, at Node's default concurrency (11 on the laptop's 12 cores), no test
failed with `WRAPPER_NOT_READY`, and no job record of the measured plants failed with "detached wrapper did not become
ready". So `HANDSHAKE_MS` stays 10 s, and `src/config.ts`'s line and its test stay unchanged (Decision 2): the next such
failure names its cause through the message of Change 2.

| Run | Tests | Pass | Fail | Duration | `WRAPPER_NOT_READY` | Failed test |
|---|---|---|---|---|---|---|
| 1 | 601 | 600 | 1 | 334.5 s | 0 | T-10 width test of `test/cli/status.test.ts` (A-100) |
| 2 | 601 | 600 | 1 | 347.8 s | 0 | the same |
| 3 | 601 | 600 | 1 | 335.9 s | 0 | the same |
| 4 | 601 | 600 | 1 | 339.3 s | 0 | the same |
| 5 | 601 | 600 | 1 | 336.0 s | 0 | the same |

Messages: no `WRAPPER_NOT_READY` and no "detached wrapper" line in any run's output. The one failure of each run is "T-10:
every line of an open question in limen status is at most 100 characters, a word of 150 characters cut across lines"
(`test/cli/status.test.ts:442`), whose output held `limen-alerts.timer is not active` and the alerts' install hint, `node
…/seat/alerts.ts install --account <account>`, a line wider than 100 characters at the run copy's path: the symptom of
A-100, which R-161 does not touch (it changes neither `src/project/summary.ts` nor `src/platform/linux.ts`). It was not
run again for a green result (D-029); Open point 1.

How the runs were made. Each run is `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-161.cause-<n> src/job/spawning.ts test/plant.ts <the 23 test files>`. The tool copies
`HEAD` with the given paths from the working tree into a new folder in the gate's private `TMPDIR`, and runs the test
files there with `node --test --test-timeout=180000` and no `--test-concurrency`: the runner, environment and
concurrency of R-158's run. Giving `src/job/spawning.ts` puts Change 2 in place, so the tool's verdict line ("… fail at
HEAD (exit 1)", then `fails-before: exit 0`) does not apply to these runs. The 22 files are the test files of R-158's
commit (`R-158-test-runs-without-force-exit/outcome.md` → Done 4: the 21 files that call `until` or `release`, and
`test/structure.test.ts`): `test/cli/continue.test.ts`, `test/cli/github.test.ts`, `test/cli/land-refusals.test.ts`,
`test/cli/old-hosted.test.ts`, `test/cli/old-names.test.ts`, `test/cli/spawn.test.ts`, `test/cli/status.test.ts`,
`test/cli/stop.test.ts`, `test/fake-engine.test.ts`, `test/job/spawning.test.ts`, `test/plant.test.ts`,
`test/project/seat.test.ts`, `test/runtime/start-queue.test.ts`, `test/runtime/wrapper.test.ts`, `test/s1-spawn.test.ts`,
`test/s2-herdr.test.ts`, `test/s3-finish-wake.test.ts`, `test/s4-steering.test.ts`, `test/s6-keeper.test.ts`,
`test/s8-groups.test.ts`, `test/s9-housekeeping.test.ts`, `test/structure.test.ts`; the 23rd is `test/cli/land.test.ts`
(Decision 3). Nothing else ran beside them. The runs' copy of `test/job/spawning.test.ts` lacked the stand-in's guard of
Done 3, added after them; the guard changes no test's path through `src/`.

Handshake times under that load. For the measurement, `test/plant.ts` held a temporary function, given to the tool as a
path, so each run's copy had it, and removed after run 5 (`git status` lists `test/plant.ts` unchanged). At each plant's
cleanup, after its processes were stopped and before its folder was removed, it read every `.limen/jobs/*/record.json`
of the plant and appended one line per record to `node_modules/.rebuild-review/R-161.handshakes.jsonl`, with the time
from the record's `null` → `starting` transition to its `starting` → `running` one:

```ts
async function r161Handshakes(parent: string): Promise<void> {
	const out = fileURLToPath(new URL("../node_modules/.rebuild-review/R-161.handshakes.jsonl", import.meta.url));
	let text = "";
	try {
		for (const entry of await readdir(parent, { recursive: true })) {
			if (/(^|\/)\.limen\/jobs\/[^/]+\/record\.json$/.test(entry)) {
				const record = JSON.parse(await readFile(join(parent, entry), "utf8"));
				const { state, failure, transitions } = record;
				const at = (from: string | null, to: string) =>
					transitions.find((step: { from: string | null; to: string }) => step.from === from && step.to === to)?.at;
				const [started, running] = [at(null, "starting"), at("starting", "running")];
				const handshakeMs = started && running ? Date.parse(running) - Date.parse(started) : null;
				text += `${JSON.stringify({ handshakeMs, run: process.cwd(), entry, state, failure, transitions })}\n`;
			}
		}
	} catch (error) {
		text += `${JSON.stringify({ parent, error: String(error) })}\n`;
	}
	if (text) {
		await writeFile(out, text, { flag: "a" });
	}
}
```

The time runs from the job's creation, so it holds the spawn's worktree, tab and wrapper launch as well as the wait
that `HANDSHAKE_MS` bounds, which starts only once the wrapper's process runs: it is an upper bound of that wait. Run 1's
lines hold the transitions without the computed time (the function computed it from run 2 on); the other runs, each 350
records of the plants (299 with a handshake), sorted, in ms:

| Run | Min | Median | 95th | 3rd slowest | 2nd slowest | Slowest | ≥ 1 s | ≥ 5 s |
|---|---|---|---|---|---|---|---|---|
| 2 | 341 | 1,516 | 2,002 | 3,048 | 3,621 | 13,777 | 229 | 1 |
| 3 | 344 | 1,455 | 1,893 | 3,799 | 6,749 | 13,872 | 225 | 2 |
| 4 | 351 | 1,420 | 1,973 | 5,279 | 5,727 | 14,178 | 221 | 3 |
| 5 | 330 | 1,456 | 1,941 | 2,980 | 3,512 | 13,471 | 224 | 1 |

The slowest record of each run is a `block` job of "launches queued behind a slow sibling wait past the old 10-second
lock deadline, and one slot makes one member" (`test/s8-groups.test.ts:133`), whose Git hook holds the job's checkout,
before its wrapper starts, for the test's own 12 s (`delay(12_000)`), so its time is the test's hold and not load; that
spawn's wait passed. Without it the slowest is 6,749 ms (run 3, a `say-done` job), then 5,727 ms (run 4, `say-done`) and
5,279 ms (run 4, a continuation): below the 10 s bound even as an upper bound of the wait.

The two failures of A-099 (R-158's run, concurrency 11) and the two of R-065's review round 2 (Decision 3) did not recur
here; with the message of Change 2, the next one says whether the bound passed or the wrapper's group ended first.

## Done

1. `src/job/spawning.ts`, `waitForHandshake` (Change 2): after its loop and its last read of the record, and before
   Limen's own TERM to the wrapper's group, it fixes the cause: "it did not leave starting within <n> s" when the bound
   passed with the wrapper's process alive, "it ended with <signal | exit code N> before its handshake" when the
   process ended first. The error is `WRAPPER_NOT_READY`, "detached wrapper did not start (<cause>); inspect the job
   record", and the job's failure (kind `launch`) "detached wrapper did not become ready (<cause>)". Before, the
   "(it ended with …)" was built after the TERM, from the end that TERM may have caused, so a handshake past the bound
   read as an end by SIGTERM.
2. `waitForHandshake` takes the bound as an optional third argument, `HANDSHAKE_MS` by default; its two callers
   (`src/job/spawning.ts:816`, `src/job/continuation.ts:657`) pass none. The test of the bound gives 300 ms, so no
   test waits the real bound (T-31 (4)), and no knob comes back for it (`src/config.ts` lists `LIMEN_HANDSHAKE_MS` as
   removed).
3. `test/job/spawning.test.ts` (Change 1), three tests on a starting job's folder with the tests' systemd and a
   stand-in for the wrapper, a Node process detached into a group of its own with no TERM handler:
   - "WRAPPER_NOT_READY: a wrapper still starting at the bound fails naming the bound, not the end of Limen's own
     TERM" (`:182`): the error and the failure detail name "it did not leave starting within 0.3 s";
   - "WRAPPER_NOT_READY: a wrapper whose group a TERM from outside ends before its handshake fails naming that end"
     (`:195`): the test sends the TERM to the group; both name "it ended with SIGTERM before its handshake";
   - "WRAPPER_NOT_READY: a wrapper that exits before its handshake fails naming its exit code" (`:210`): both name
     "(it ended with exit code 3", as before the change.
   The stand-in refuses to return a pid of 0, which would make a group signal reach the test's own process group.
4. Change 3: the runs of `## Cause`; the bound stays (branch 3), so `src/config.ts` and `test/config.test.ts` are
   unchanged.

No `git rm` or `git mv` was used; the index is untouched. New untracked file: this one.

## Proof

The implementer's runs (D-161 (a): the scope's tests, `tsc`, `check.mjs`, Biome, and Change 3's runs; not the gate):

- The new tests after the change: `node --test --test-reporter=spec --test-name-pattern='WRAPPER_NOT_READY'
  test/job/spawning.test.ts` → exit 0, 3 tests, 3 pass (0.9 s); the whole file, `node --test --test-reporter=spec
  test/job/spawning.test.ts` → exit 0, 8 tests, 8 pass (2.8 s).
- AC-1: `node --test test/job/spawning.test.ts test/cli/spawn.test.ts test/cli/continue.test.ts test/config.test.ts` →
  exit 0, 148 tests, 148 pass, 0 fail (140.1 s), on the final test file.
- `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-161.fails-implementer` → exit 0:
  `test/job/spawning.test.ts` at `HEAD`, tests 8, pass 6, fail 2 (12.5 s); the two failures are those of
  `## Fails before`.
- Change 3: the five runs of `## Cause`, outputs `node_modules/.rebuild-review/R-161.cause-1` to `-5` and
  `R-161.handshakes.jsonl` (local, ignored by git).
- `npx tsc --noEmit` → exit 0, no output.
- AC-4: `npx biome check --error-on-warnings .` → exit 0, "Checked 441 files … No fixes applied.";
  `npx biome check --error-on-warnings adrian-rebuild` → exit 0, "Checked 44 files … No fixes applied.";
  `node adrian-rebuild/tools/check.mjs` → exit 0, "… PL summaries: 664 files; ticket folders: 144; changes: 136
  entries; 0 errors" (with this file in place).
- AC-2 and AC-3 (`fails-before.mjs` with `--out node_modules/.rebuild-review/R-161.fails`, the gate): the main
  session's runs.

## Fails before

The implementer's run with the three tests in place (before the stand-in's guard of Done 3, which moved them by four
lines) and `src/` still `HEAD`'s: `node --test --test-reporter=spec --test-name-pattern='WRAPPER_NOT_READY'
test/job/spawning.test.ts` → exit 1, 3 tests, 1 pass, 2 fail (10.6 s):

```
✖ WRAPPER_NOT_READY: a wrapper still starting at the bound fails naming the bound, not the end of Limen's own TERM (10179.789665ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
    Comparison {
      class: 'environment',
      code: 'WRAPPER_NOT_READY',
  +   message: 'detached wrapper did not start (it ended with SIGTERM); inspect the job record'
  -   message: 'detached wrapper did not start (it did not leave starting within 0.3 s); inspect the job record'
    }
✖ WRAPPER_NOT_READY: a wrapper whose group a TERM from outside ends before its handshake fails naming that end (52.40582ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
    Comparison {
      class: 'environment',
      code: 'WRAPPER_NOT_READY',
  +   message: 'detached wrapper did not start (it ended with SIGTERM); inspect the job record'
  -   message: 'detached wrapper did not start (it ended with SIGTERM before its handshake); inspect the job record'
    }
✔ WRAPPER_NOT_READY: a wrapper that exits before its handshake fails naming its exit code (48.120091ms)
```

At `HEAD` the third argument is ignored, so the first test waits the real 10 s, and `HEAD`'s message names the end of
Limen's own TERM, the same message as the second test's TERM from outside: A-099. The third test passes at `HEAD` as
Change 1 asks ("keeps its message"). `fails-before.mjs` without paths gives the same two failures at `HEAD` (`## Proof`).

The main session's runs (AC-2, AC-3), on the final tree: `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-161.fails` → exit 0, `test/job/spawning.test.ts` at `HEAD` `51f1dc0b`, 8 tests, 6 pass,
2 fail: the bound's test and the outside TERM's test, each with `HEAD`'s "(it ended with SIGTERM)". `node
adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-161.gate` → exit 0, 2997 of 2997 tests in 758 s,
and 745 of 745 of `adrian-rebuild/tools` (D-213).

## Deviations from the ticket

1. Change 1's third item names "the existing test of a wrapper that exits before its handshake"; no such test existed
   (`git grep` for `WRAPPER_NOT_READY` and "did not become ready" finds none under `test/` at `HEAD`, at `ad0ab96` or at
   `rebuild-base`). The third test is new; it asserts the part of the message that `HEAD` already gave, "(it ended
   with exit code 3", so it passes before and after the change.
2. The tests hold the wrapper past the bound by a stand-in process and a bound of 300 ms given to `waitForHandshake`
   (Done 2), not by the tests' `systemd-run`: a spawn through the plant would wait the real 10 s.
3. Change 3's runs used `fails-before.mjs` as their runner, with `src/job/spawning.ts` and a temporary
   `test/plant.ts` given as paths (`## Cause`): the session's permissions do not let a command set `TMPDIR`, and
   `test/cli/github.test.ts` needs the gate's private `TMPDIR` (R-158 → Proof). The measuring function in
   `test/plant.ts` was removed after run 5. The runs took 5.6–5.8 min each, not the 10 min Decision 2 estimated.

## Open points

1. `test/cli/status.test.ts`'s T-10 width test failed in each of the 5 runs (5 of 5), with A-100's symptom (`## Cause`).
   A-100 is recorded with its fix ticket R-168 (D-225), so the runs went on to the ticket's 5; the test was not run
   again for a green result (D-029). For R-168: in these runs, at the copy's path in the gate's private `TMPDIR`, the
   symptom came every time, where A-100 counted it once in R-160's run and 10 of 10 runs of the file alone passed.
2. The handshake times of `## Cause` are from creation to handshake; the spawn's wait itself is not recorded anywhere.
   The slowest load-related value, 6.7 s, leaves 3.3 s to the bound even as an upper bound.

## Unmeasured

Nothing of the change: its messages are checked by the three tests here. The bound's margin under the seat's own load
is not measured here; M-11 (failure kinds per ticket) counts the seat's `launch` failures, whose detail now names the
bound or the wrapper's end.
