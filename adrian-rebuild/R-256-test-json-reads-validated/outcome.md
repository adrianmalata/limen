<!-- PL: Wynik R-256 (17.12, przy a3f281ee, przebieg nocny D-279): skan rzutowań w
`test/structure.test.ts` liczy też `JSON.parse` przyjęty przez zadeklarowany typ inny niż `unknown` (deklaracja,
zwrot z funkcji, strzałka), a test na fiksturze padał przed zmianą. Wszystkie 36 odczytów w `test/` (25 + 11, jak w
tickecie) czyta JSON przez walidatory modułów `src/` albo przez walidatory złożone z `src/boundary.ts`, a `engineLines`
z `test/plant.ts` bierze walidator zamiast parametru typu; `CASTS.test` zostaje 0. Bramka sesji głównej zielona,
fails-before bez padającego testu, jak przewiduje D-276 (4) dla zmiany samych testów; recenzja PASS w rundzie 1. -->

# R-256 outcome

## What was done

1. **The scan** (Change 1, `test/structure.test.ts`). `castsIn` adds, beside each `as` and `<T>value`, the node by
   which a declared type takes `JSON.parse`'s `any` (`typedParse`): a variable, property or parameter declaration
   annotated with a type other than `unknown` whose value is `JSON.parse(…)` inside any parentheses; a `return
   JSON.parse(…)` whose nearest function declares a return type other than `unknown`; and an arrow with an expression
   body `JSON.parse(…)` that declares such a type. For a function's return, `Promise<unknown>` counts as `unknown`, the
   form of an async function that claims nothing (`test/research/fetch.test.ts:83`, which the ticket's inventory did
   not count either). A member read, an unannotated read and an `unknown` annotation are not counted. The new fixture
   test "the cast scan counts JSON.parse taken by a declared type, as a value or a return, and skips unknown, a member
   read and an unannotated read" shows six counted forms (a declaration, one in parentheses, a class property, a typed
   function's return, a typed arrow, an async function's `Promise<number[]>` return) and seven not counted (`unknown`,
   a member read, an unannotated declaration, a function declared `unknown`, an async one declared `Promise<unknown>`,
   an unannotated arrow, and an unannotated arrow inside a typed function). The runtime count stays 0.
2. **The reads** (Change 2). At `a3f281ee` the wider scan counts 36 sites in `test/` (`36 casts in test/, baseline
   0`), the ticket's 25 declarations and 11 returns in the same files; each now reads its JSON through a validator, and
   `CASTS.test` stays 0 with the wider count. The table below names each site's read. Shared pieces:
   - `test/checked-json.ts` (new): `checkedJson(file, text, validator)`, `parseJson` of `src/boundary.ts` that throws
     the typed BAD_DATA, so a text the validator refuses fails the test with its file, field and expectation; and
     `stringsByName`, an object whose every field is a string (a manifest's dependencies, a fetch's headers).
   - `test/plant.ts`: `engineLines(dir, name, validator)` takes a validator instead of a type parameter (its site,
     `(line): T => JSON.parse(line)`, was the generic `T` of the ticket), with an overload without one that gives
     `unknown[]` for the 17 calls of `test/fake-engine.test.ts` that compare whole lines in `assert.deepEqual`; its
     typed readers get validators: `engineEvents` (`engineEvent`), `engineViews` (`engineView`, `viewRecord`, with
     `PRESET` and `HISTORY_REPLACED` of `src/runtime/bridge-view.ts`) and `requests` (`fetched`), each refusing a
     field its type does not hold, so a whole-object comparison keeps its strength; `transcriptEntry` reads an entry
     of a fake session's `fake.jsonl` for the five callers that named a type of their own; `engineArgs(plant, id)`
     reads a job's `fake-argv.json` as a list of strings for the eight argv sites.
3. **The comment above `CASTS`** (Change 3) names the annotation form beside `as`: `const x: T = JSON.parse(…)` or a
   return of it from a function declared to give a `T`, with R-256 among the parts of R-082 that lowered the counts.

### The 36 sites and their reads

| Site at `a3f281ee` | Read now |
| --- | --- |
| `test/structure.test.ts:42` `pkg: { scripts }` | `checkedJson` with `object` and `string` of `src/boundary.ts`, the script texts |
| `test/plant.ts:120` `jobWait`, `Partial<JobRecord>` | `readRecordSync` of `src/job/record.ts`; the waiter child imports it by its URL |
| `test/plant.ts:955` `installedAs`, `Record<string, unknown>` | `checkedJson(…, object())`, spread back with `Object.fromEntries` |
| `test/plant.ts:2090` `engineLines<T>` | `engineLines(dir, name, validator)` (above) |
| `test/hook/group-peer.test.ts:139` `receiptOf` | `receiptFields`: state, attempts, token, owner, uncertain by boundary validators |
| `test/hook/group-peer.test.ts:246` `deliveryData` | `deliveryFields`: each event's kind and text, `findingsForToolResult` |
| `test/hook/group-peer.test.ts:785` receipt `{ state, attempts }` | `receiptFields` |
| `test/job/group-events.test.ts:29` `DeliveryData` | `deliveryData`: every field of the line, unknown fields refused, since tests compare it whole |
| `test/cli/group.test.ts:2135`, `:2322` argv | `engineArgs`; `checkedJson(…, arrayOf(string))` in the async `checkJob` |
| `test/cli/continue.test.ts:153`, `:493`, `:824` argv | `engineArgs` |
| `test/cli/continue.test.ts:533` `names: string[]` (fake-env.json) | `checkedJson(…, arrayOf(string))` |
| `test/hook/entry.test.ts:93`, `test/cli/spawn.test.ts:149`, `test/runtime/wrapper.test.ts:245`, `:322` argv | `engineArgs` |
| `test/runtime/wrapper.test.ts:472` `start: { head? }` | `checkedJson` with `optionalFields(…, { head: string })` |
| `test/runtime/job-setup.test.ts:47` `got: string[]` | `checkedJson(…, arrayOf(string))` |
| `test/job/filing.test.ts:78` `claimed: JobRecord` | `claimedRecord`: `readRecordOf` of `src/job/record.ts` on a copy of the claim as a folder's `record.json` |
| `test/project/routes.test.ts:79` deep copy of `FULL` | `structuredClone(FULL)`: no JSON is read at all |
| `test/seat/usage-poll.test.ts:220`, `:299`, `:361` `UsageReading` | `written(seat)`: `readUsage` of `src/project/provider-usage.ts` |
| `test/seat/engine-setup.test.ts:93` `{ version }` | `installedVersion` of `src/platform/engine-install.ts` |
| `test/seat/engine-setup.test.ts:1190` `{ dependencies }` | `checkedJson` with `stringsByName` |
| `test/seat/engine-setup-fixture.ts:185` lockfile | `packageVersions`: each `node_modules/` entry's version |
| `test/seat/engine-setup-fixture.ts:244` manifest | `checkedJson(…, object())`, `optional(stringsByName)` for its dependencies |
| `test/cli/escalate.test.ts:51`, `test/runtime/escalation-step.test.ts:81` question files | `checkedJson(…, questionOf)` of `src/job/record.ts` |
| `test/cli/github.test.ts:78`, `test/integrations/github-poller.test.ts:507` claims | `checkedJson(…, githubClaimOf)` of `src/integrations/github-review.ts` |
| `test/research/engine-run.test.ts:102` `string[]` | `checkedJson(…, arrayOf(string))` |
| `test/runtime/research-step.test.ts:101` question record | `questionRecordIn` of `src/research/requests.ts` |
| `test/seat/coordinator.test.ts:207` registration | `lastRegistration` of `src/runtime/coordinator-registration.ts` (now async) |

The typed callers of `engineLines` outside those sites take validators too: `test/fake-engine.test.ts` (`transcriptEntry`,
and `raceNote` for the `RACE` notes), `test/cli/continue.test.ts:242`, `test/hook/wake.test.ts` (`runNote`, and
`transcriptEntry` twice), `test/hook/fixed-text.test.ts` (`transcriptEntry`).

No assertion's expectation changed; some assertions read a renamed value (`written` → `kept`) or `await` a reader
that became async. The validators of Limen's own types (record, claim, question, question record, usage reading,
registration, version) rebuild the value whole and refuse a field they do not know, so each whole-object comparison
compares the same value; the test-built validators that feed a whole comparison (`deliveryData`, `engineView`,
`engineEvent`, `fetched`, `raceNote`) refuse unknown fields for the same reason; the others read only the fields their
tests read. No fixture needed a change: every file the tests write or Limen writes passed its validator.

## Fails before

The main session's run (protocol step 4): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-256.fails` → exit 1, "… pass at HEAD, so they do not show the change": the 23 new and
changed test files copied over HEAD `a3f281ee` ran there with tests 1054, pass 1046, fail 0, skipped 8. That is what
D-276 (4) and R-248 Decision 3 predict for a change of tests only: `src/` is the same at HEAD, and the scan lives in
the test file, so no test fails in that copy.

The proof is the implementer's in-tree run of the new fixture test with the start commit's `castsIn`, before the scan
changed, from the repository root with the default `TMPDIR`:

`node --test --test-name-pattern="the cast scan counts JSON.parse" test/structure.test.ts` → exit 1, tests 1, pass 0,
fail 1:

```
✖ the cast scan counts JSON.parse taken by a declared type, as a value or a return, and skips unknown, a member read and an unannotated read (10.799053ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected

  + []
  - [
  -   [
  -     2,
  -     'typed: number[] = JSON.parse(said)',
  -     false
  -   ],
  …
  -   [
  -     10,
  -     'return JSON.parse(said);',
  -     false
  -   ]
  - ]
```

After the scan changed and before any read changed, `node --test --test-name-pattern="T-27: the casts"
test/structure.test.ts` → exit 1: `36 casts in test/, baseline 0: remove the site added`, with the runtime's count at
its baseline 0. That is the recount at `a3f281ee` the main session asked for: 36, as the ticket's 25 + 11.

## Proof

Each command from the repository root, after the change, with the default `TMPDIR`; no test failed for want of a
private one. The full gate and `fails-before.mjs` are the main session's (D-161 (a)).

| Command | Exit | Count |
| --- | --- | --- |
| `node --test test/structure.test.ts` (AC-1) | 0 | tests 118, pass 118, fail 0 |
| AC-2's `node --test` of its 19 files, as the ticket writes it | 0 | tests 815, suites 4, pass 815, fail 0 |
| `npx tsc --noEmit` (AC-3) | 0 | — (a first run asked two type fixes in new code, made) |
| `npx biome check --error-on-warnings test` (AC-4) | 0 | 219 files checked (a first run asked one format change, made) |
| `node --test test/plant.test.ts` (the waiter's own tests) | 0 | tests 12, pass 12, fail 0 |
| `node --test test/fake-engine.test.ts test/hook/fixed-text.test.ts` with 13 of AC-2's files | 0 | tests 352, pass 352, fail 0 |
| `node --test test/cli/group.test.ts test/hook/wake.test.ts test/cli/seat-sweep.test.ts test/cli/land.test.ts` | 0 | tests 338, suites 2, pass 338, fail 0 |
| `node --test` of the other 19 files that use the changed readers of `test/plant.ts`: `test/job/criteria-runs.test.ts test/cli/ticket.test.ts test/job/landing.test.ts test/cli/stop.test.ts test/old-names.test.ts test/cli/show.test.ts test/runtime/pruning.test.ts test/hook/communication.test.ts test/cli/ask.test.ts test/cli/init.test.ts test/cli/steer.test.ts test/job/spawning.test.ts test/cli/status.test.ts test/project/main-guard.test.ts test/job/continuation.test.ts test/cli/abandon.test.ts test/registry.test.ts test/runtime/launcher.test.ts test/platform/requirements.test.ts` | 0 | tests 652, suites 1, pass 652, fail 0 |
| `node adrian-rebuild/tools/check.mjs` (after this file) | 0 | 0 errors, PL summaries 1077 files |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files checked |

The waiter's child now loads the record module: `node --test test/cli/spawn.test.ts`, which waits on a job 65 times,
took 339 s before the change and 347 s after it (one run each, 172 tests passing both times).

AC-1's run includes T-29's one identifier per test name, T-30's comment scan and T-31's scan of real waiting, which
reads the waiter's code as a child's, each green. No test of this ticket sleeps, retries or relies on a time re-check.

AC-5 (judgment), the facts for it: the fixture test failed before the scan changed (above) and covers both counted
forms and the three uncounted ones; the table names each read and what it checks; no assertion's expectation changed.

## Deviations

1. Files beyond AC-2's 19: `test/checked-json.ts` (new), `test/fake-engine.test.ts`, `test/hook/wake.test.ts` and
   `test/hook/fixed-text.test.ts`, whose typed calls of `engineLines` named a type parameter the helper no longer has.
2. `engineLines` keeps a form without a validator, an overload that gives `unknown[]`, for the 17 whole-line
   comparisons of `test/fake-engine.test.ts`: they claim no type, and the ticket leaves arguments of `assert.deepEqual`
   out of scope.
3. The scan counts a property and a parameter declaration and a typed arrow's expression body beside the two forms the
   ticket names, and takes `Promise<unknown>` as a function's `unknown`; the fixture test shows each.
4. `test/project/routes.test.ts:79` read no outside data: it deep-copied a constant through JSON. `structuredClone`
   copies it with no read, which removes the site rather than validating it.
5. `test/job/filing.test.ts` reads the terminal claim through `readRecordOf` on a copy named `record.json`, since
   `src/job/record.ts` exports no reader of a claim and `src/` is out of scope.
6. `registration` of `test/seat/coordinator.test.ts` became async to use the module's reader (`lastRegistration`), so
   its five calls await it.

## Unmeasured

None: every change is test code that the runs above drive.

## Open points

1. The same unchecked `any`, one call away, stays where the ticket leaves it out of scope: `test/cli/spawn.test.ts:3027`
   `const json = (path: string) => JSON.parse(…)` has no declared type, and its results are annotated at `:3261`
   (`argv: string[]`), `:3342` (`names: string[]`) and `:3658` (`got: string[]`); `test/cli/group.test.ts:2448` declares
   `(): GroupRun["members"] => JSON.parse(…).members` and `test/plant.ts:793` `groupMembers(…): GroupRunMember[]`
   returns `JSON.parse(…).members`, two typed returns of a member read. Neither form is counted by the scan Decision 1
   settled; R-082 may take them with the ratchets it closes. (Line numbers of the tree after the change.)
2. The waiter (`jobWait`) now ends with the record's BAD_DATA for a record the validator refuses, where it read a
   partial record before; every waited job of the runs above had a record that reads.
3. `claimsType` (`test/structure.test.ts`) takes `Promise<unknown>` as `unknown` on any function's return, async or
   not, so a non-async `(): Promise<unknown> => JSON.parse(x)` would not be counted; no such site exists (review round
   1, note 2). R-082 closes the cast ratchets and may take it with point 1.
