<!-- PL: Wynik R-218 (zamknięty 12.12: bramka sesji głównej zielona, recenzja PASS w rundzie 1): przebieg badawczy nie dostaje już narzędzia `finish` ani jego hooka.
Role uruchamiane przez runner (sędzia i badacz) mają własny zestaw narzędzi `read` i `bash`, a zestaw hooków badań to
`steering` i `rate-limit`, więc ostatnia wiadomość przebiegu jest jedyną drogą podania raportu, który runner czyta.
Recenzent zachowuje `finish`; opis przebiegu w `docs/seat/README.md` mówi to samo. Testy zakresu, tsc, Biome i
check.mjs zielone, pełna bramka sesji głównej też. -->

# R-218 outcome

## What was done

1. **The roles' tools** (`src/runtime/roles.ts`): a new set `RESEARCH_READS`, `{ tools: ["read", "bash"], skills: [],
   readOnly: true }`, which `judge` and `researcher` (`startedBy: "runner"`) take. `READS` keeps
   `["read", "bash", "finish"]` and is the reviewer's alone. Its comment now names only the reviewer's checks. The new
   set's comment says why a research run has no `finish`: the runner takes the report from the run's final message
   alone and never reads `finish`'s handoff (A-114, D-262 (2)). The doc comment of `SessionTools` now says that the list
   of a role a job's engine runs names `finish`, not every list.
2. **The hook set** (`src/runtime/hook-set.ts`): `hookSet({ session: "research" })` is `["steering", "rate-limit"]`.
   The header comment drops `finish` from a research run's hooks and gives the reason (A-114, D-262 (2)). `ownHooks`
   is unchanged: a research run's factories still read `LIMEN_JOB` and see a job's set, but Pi loads only the entries
   the runner passes with `--extension`, so `hook/finish.ts` is not loaded in a run.
3. **The docs** (`docs/seat/README.md`, line 168, "A run."): "Pi runs from root's install with the role's tools `read`
   and `bash`, no skill, the hooks `steering` and `rate-limit`, and the route's provider, model and reasoning level; the
   run has no `finish`, neither the tool nor its hook, so its final message is its report."
4. **Tests** (each fails before the change, see below):
   - `test/runtime/hook-set.test.ts`: "a research run gets steering and rate-limit, each in a job's set too, and
     nothing else"; its comment gives A-114 and D-262 (2) as the reason.
   - `test/runtime/roles.test.ts`: "E-5: no tool list of a role an engine runs is empty, every role a job's engine
     runs holds finish, and no role the research runner starts holds it". It asserts one object with three lists
     (`empty`, `jobWithoutFinish`, `runnerWithFinish`), each expected empty, so a failure names the roles that break
     each part. It imports the `JobRole` type for its local `names` function.
   - `test/research/engine-run.test.ts`: the argv test now expects `--tools` `read,bash`. Its extensions stay compared
     with `hookSet({ session: "research" })`'s entries, which the hook-set test pins literally. A comment above it
     gives A-114, D-262 (2) and R-210 Decision 3.

`hook/finish.ts`, `hook/steering.ts` and `src/research/engine-run.ts` are unchanged. The runner already passes
`role.tools` and the research set to `argvFor`, so the shorter lists reach Pi with no code change there. Steering's
`finish` check (`state.finished`) never fires in a run, and nothing in a run depends on it, since the group hook does
not load there.

## Proof

Run from the repository root on the working tree. Per D-161 (a) the full gate is the main session's.

| Command | Exit | Result |
| --- | --- | --- |
| `node --test test/runtime/hook-set.test.ts test/runtime/roles.test.ts test/research/engine-run.test.ts` (AC-1) | 0 | 39 tests, 39 pass |
| `npx tsc --noEmit` (AC-2) | 0 | no output |
| `npx biome check --error-on-warnings src test` (AC-3) | 0 | 428 files, no fixes |
| `git grep -n "tools .read. and .bash., no skill, the hooks .steering. and .rate-limit." -- docs/seat/README.md` (AC-4) | 0 | one line, `docs/seat/README.md:168` |
| `node --test test/structure.test.ts` (the tree's comment, word and structure scans) | 0 | 84 tests, 84 pass |
| `node --test test/hook/entry.test.ts test/project/modules.test.ts test/project/routes.test.ts test/runtime/engine.test.ts test/runtime/wrapper.test.ts test/research/*.test.ts` (the other tests that read the role table or the hook sets, and every research test) | 0 | 224 tests, 224 pass |
| `node adrian-rebuild/tools/check.mjs` | 0 | `0 errors` |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | no fixes |

AC-5 (judgment): a research run's argv names `--tools read,bash` and the extensions `steering` and `rate-limit` only
(the engine-run test), so the run has neither the `finish` tool nor the hook that registers it. Its report reaches the
runner only as the stream's last non-empty assistant text (`src/research/engine-run.ts`, unchanged). Every role a
job's engine runs (worker, reviewer, quality, team, group-member) still holds `finish` (the roles test), and a job's
hook set still starts with `finish` (the unchanged job hook-set test).

## Failing before the change

The three tests were written first and run before any change to `src/` or `docs/`:

```
node --test test/runtime/hook-set.test.ts test/runtime/roles.test.ts test/research/engine-run.test.ts
exit 1 · tests 39 · pass 36 · fail 3
```

- `a run's engine gets the researcher's tools, no skill, the research hooks, the route and the record's id as its
  label, in its work folder`: actual `'read,bash,finish'`, expected `'read,bash'`.
- `a research run gets steering and rate-limit, each in a job's set too, and nothing else`: actual
  `[ 'finish', 'steering', 'rate-limit' ]`, expected `[ 'steering', 'rate-limit' ]`.
- `E-5: no tool list of a role an engine runs is empty, every role a job's engine runs holds finish, and no role the
  research runner starts holds it`: actual `runnerWithFinish: [ 'judge', 'researcher' ]`, expected
  `runnerWithFinish: []`.

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-218.fails`
(2026-12-12) → exit 0: the three changed test files at `HEAD` `b498dba8` (`test/runtime/hook-set.test.ts`,
`test/runtime/roles.test.ts`, `test/research/engine-run.test.ts`) → 39 tests, 36 pass, 3 fail, the three named under
"Failing before the change". The main session's gate, `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-218.gate` → exit 0 (4162/4162, tools 869/869).

## Deviations from the ticket

None. Out of scope and not touched: the prompt texts (R-078), how the runner takes the report (R-210 Decision 3), and
the job roles' tools and hooks.

## Unmeasured

- `unmeasured`: whether a real model that finds no end tool ends its turn with its report as its last text (the
  ticket's Risk). No M-NN of `plan.md` → `## Measurement` covers it; the ticket's row names seat step 8.2, whose trial
  question shows it with the real engine.
