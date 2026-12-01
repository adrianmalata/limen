<!-- PL: Wynik R-129 (szkic implementera, 1.12, przy `36153af`): nowy moduł `src/project/model-prices.ts` to jeden
moduł pliku cen `~/.limen/prices.json` (zapis, odczyt, `costOf` według reguły pi-ai z każdym zapisem cache jako 1 h);
hook `communication` przy każdym starcie sesji kopiuje do niego stawki modeli `anthropic` z rejestru modeli Pi przez
adapter, a błąd zapisuje jako side failure joba albo plik odmowy koordynatora. `limen show` i `limen stats` liczą
koszt każdego wpisu z usage, a brak ceny pokazują jako `unknown` z powodem. Runda poprawek 1 (Decyzja 5): identyfikator
modelu z pliku sesji wypisywany przez `shownField` (F1, test z nową linią padał przed poprawką), testy rozdzielone po
jednym powodzie (F2), „project” w komentarzu testu (F3). Stan: zrobiony; bramka 1922/1922, recenzja PASS
w rundzie 2; `unmeasured`, seat: krok 5.18. -->

# R-129 outcome

## Done

1. `src/project/model-prices.ts` (new, Change 1): `PRICES_FILE`, `pricesFile(folder = seatDir())`, the version-1
   types (`ModelPrices`, `ModelRates`, `Rates`, `Tier`); `writePrices(path, prices)`, synchronous for the hook, through
   `atomicWriteSync` after a `mkdirSync` of the seat folder; `readPrices(path)` through `parseJson` and validators of
   `src/boundary.ts`, `undefined` for ENOENT, the typed `BAD_DATA` for another format, `PRICES_UNREADABLE`
   (environment) for any other read failure; `updatePrices(path, models, now)`, which writes only when the file holds
   no models that read or other ones (`isDeepStrictEqual`); `catalogRates(models)`, which keeps each model's four rates
   and its tiers by id, sorted, the first of a repeated id; `costOf(tokens, rates)`, pi-ai's `calculateCost` rule
   (the tier with the highest `inputTokensAbove` below the call's input + cache read + cache write replaces the base
   rates) with every cache write at twice the input rate (Decision 2); and the readers' pricing: `readPriceList`,
   `costOfEntries` (one call per entry with a usage, Decision 3), `sumCosts`, `costText` (`$1,234.56`, or `unknown`
   when any entry is unpriced) and `unpricedText` (`<n> entries: <reason>`). The reasons: `no file <path>`, the read's
   error message, `no rates for <model> in <path>`, `the session named no model`.
2. The adapter (`src/runtime/pi-api.ts`, Change 2): `PiCostRates`, `PiCostTier`, `PiModelCost`, `PiModel`
   (`provider`, `id`, `cost` with `tiers`), `PiModelRegistry` (`getAll()`), and `modelRegistry` in `PiContext` with
   its context check; the guard `piModels(place, context, provider)` checks that every model of `getAll()` names its
   provider as a string and that each model of `provider` has the full shape (each rate a finite number of at least
   0, each tier with its threshold), names a wrong one by its index in the whole list, and returns those models.
3. The type contract (`test/runtime/pi-contract.ts`, Change 2): assigns Pi's `ExtensionContext` (now with
   `modelRegistry`) to `PiContext` as before, and checks that the registry's `getAll` and a catalog model's `provider`
   and `id` check something, that a model has `cost`, and, wherever the cost's type resolves, each of its fields and
   each field of its tiers (Deviation 4).
4. The hook (`hook/communication.ts`, Change 3): the `session_start` handler sends or keeps the context message as
   before, then returns `capturePrices`, which reads the context's registry through `piContext` and `piModels` of
   provider `anthropic` and calls `updatePrices(pricesFile(), catalogRates(…), new Date())`, synchronously. Any failure
   (a registry that throws, a guard's refusal, a write that fails) is caught and kept, never thrown into the session
   (Deviation 1): in a job by `recordSideFailure` (new in `src/job/record.ts`: a `running` transition that appends
   `{ channel: "prices", message, at }` to `sideFailures`, then the log line `prices: <message>`); in a coordinator's
   session by `writeCoordinatorRefusal` (field `context.modelRegistry`), which `limen status` names. A failure that has
   no place (a coordinator outside a project, a job environment without its folder) or whose keeping fails goes on to
   Pi as `PRICES_NOT_RECORDED` (environment), never as a guard's refusal, so a job never ends `failed` for it.
5. The session reader (`src/job/usage.ts`, Change 4): each `SessionEntry` gains `model`, the model that priced it:
   an assistant message's own `model` (the id after the provider), a `usage` entry's own `model`, else for an entry with
   a usage (a compaction, a branch summary) the session's model at it, the last `model_change` (now read) or assistant
   message before it; `undefined` before any (Deviation 2). `readOwnEntries(jobDir, startedAt)` returns a job's own
   entries, which `readSessionUsage` now sums.
6. `limen stats` (`src/job/statistics.ts`, Change 4): reads the price file once (`projectStatistics(cwd, sessions,
   prices = pricesFile())`, Deviation 6), prices each job's own entries and the coordinator sessions' entries; the
   table gains a right-aligned `cost` column, the `Lands` line `· cost <per land>`, the `Coordinator` line `· cost
   <sum>`; every sum with an unpriced entry is `unknown`, and `Not read` names each reason as `the cost of <n> entries:
   <reason>`, the jobs' and the coordinator's together (Deviation 3).
7. `limen show` (`src/job/listing.ts`, `src/job/view.ts`, Change 4): the `tokens` line ends with `· cost <cost>`;
   when unknown, a line `unpriced <n> entries: <reason>` follows it, in the piped and the terminal views.
8. Docs (Change 5): `docs/commands.md` → Inspect jobs: the cost in `show` and `stats`, its source (Pi's catalog
   through the price file), pi-ai's rule, the 1 h assumption and its consequence, and `unknown` with its reasons;
   `docs/jobs.md` → new section "The price file": what writes it, when, its fields, where a failure goes.
9. Tests (Change 6): `test/project/model-prices.test.ts` (new, 15): round trip with tiers, a missing file, `BAD_DATA`,
   `PRICES_UNREADABLE`, the write only when rates changed, `catalogRates`, `costOf` at the base rates, across a tier,
   the highest tier below the threshold and none at it, a cache write at twice input, `costOfEntries` priced and
   unpriced, a missing and a damaged file as reasons, `costText`. `test/hook/communication.test.ts` (+5):
   `session_start` writes Anthropic's rates only, writes nothing when unchanged (same bytes, inode and mtime),
   survives a registry that throws in a coordinator (message sent, refusal file) and in a job (side failure, log
   line, still `running`), and a guard's refusal of a model without cost kept as a side failure with no `refusal`;
   the shared `sessionContext` gives an empty registry. `test/job/statistics.test.ts` (+2): a tiered cost as the row's
   last cell, `unknown` with the model on `Not read`. `test/cli/stats.test.ts`: every golden with the cost column and
   lines at a price file the fixture writes (values computed by hand in comments), +2 tests: a model with no rates
   (row, land, coordinator `unknown`, one `Not read` part for job and coordinator) and no price file (`unknown` for a
   job with entries, `$0.00` for one with none). `test/cli/show.test.ts` (+2): the cost of a `pi-claude` turn and its
   compaction, and `unknown` with the `unpriced` line. `test/job/usage.test.ts` (+2, one updated): each entry's model,
   a job's own entries. `test/runtime/pi-contract.test.ts` (+6): the fixture's `ModelRegistry` and `Model`; fails
   without `modelRegistry`, without a model's `provider`, without its `cost`, with a tier without its threshold, and
   with a rate of another type (on `contextFits`); passes a cost that is `any`. `test/runtime/pi-api.test.ts` (+4): the
   registry's context check and `piModels`. `test/fake-engine.mjs`: its context gains Pi's `modelRegistry`, empty.
   `test/runtime/hook-set.test.ts`: the hook's seat is the test's own, and its context has a registry (Deviation 5).
10. Review round 1's fixes (`ticket.md` → Decision 5), each test first where it is a mechanism:
    - F1 (z. 16): a model id from a session file, which a job can write, is printed through `shownField`
      (`src/boundary.ts`): in `src/project/model-prices.ts`, `ratesFor`'s reason `no rates for <model> in <path>`, which
      `limen stats`' `Not read` line and `limen show`'s `unpriced` line print; in `src/job/usage.ts`, `modelLine`'s
      served routes and its requested model, which `limen show`'s `model` line prints. A newline shows as `\n` and the
      line stays one line. Tests: `test/cli/stats.test.ts` → "R-129: limen stats keeps Not read one line when a
      transcript names a model id with a newline, escaped"; `test/cli/show.test.ts` → "the detail of a job whose
      transcript names a model id with a newline keeps the model and unpriced lines one line each".
      `docs/commands.md` says it in the paragraph on the `model` line.
    - F2 (T-29 (3)): `test/runtime/pi-api.test.ts`'s combined `piModels` test is three, one per refusal (a tier without
      its threshold, a model with no provider, a catalog that is not a list); `test/project/model-prices.test.ts`'s
      combined `costOfEntries` test is two, one per reason (no rates for the model, no model named), and so is the
      test of a missing and a damaged price file, by the same rule (Deviation 9).
    - F3 (T-18): the comment of `test/cli/show.test.ts`'s `prices` helper says "project".

## Proof

All from the repository root, at `HEAD` `36153af` with this run's tree, under D-161 (a): the tests of the scope,
`npx tsc --noEmit`, `check.mjs` and Biome; not the gate (AC-9) and not `fails-before.mjs` (AC-8), which the main
session runs.

After review round 1's fixes (Decision 5), the tree as it now stands:

- AC-1 `node --test test/project/model-prices.test.ts`: exit 0; tests 17, pass 17, fail 0.
- AC-2 `node --test test/hook/communication.test.ts`: exit 0; tests 65, pass 65, fail 0.
- AC-3 `node --test test/job/statistics.test.ts`: exit 0; tests 9, pass 9, fail 0.
- AC-4 `node --test test/cli/stats.test.ts`: exit 0; tests 21, pass 21, fail 0.
- AC-5 `node --test test/cli/show.test.ts`: exit 0; tests 7, pass 7, fail 0.
- AC-6 `node --test test/job/usage.test.ts`: exit 0; tests 13, pass 13, fail 0.
- `node --test test/runtime/pi-api.test.ts`: exit 0; tests 47, pass 47, fail 0.
- `node --test --test-concurrency=4 test/structure.test.ts test/registry.test.ts test/help.test.ts
  test/runtime/pi-contract.test.ts` (AC-7 among them): exit 0; tests 143, pass 143, fail 0.
- `npx tsc --noEmit`: exit 0. AC-10 `npx biome check --error-on-warnings .`: exit 0.
  `node adrian-rebuild/tools/check.mjs`: exit 0 ("0 errors"). `npx biome check --error-on-warnings adrian-rebuild`:
  exit 0.

The first run, before review round 1:

- AC-1 `node --test test/project/model-prices.test.ts`: exit 0; tests 15, pass 15, fail 0.
- AC-2 `node --test test/hook/communication.test.ts`: exit 0; tests 65, pass 65, fail 0.
- AC-3 `node --test test/job/statistics.test.ts`: exit 0; tests 9, pass 9, fail 0.
- AC-4 `node --test test/cli/stats.test.ts`: exit 0; tests 20, pass 20, fail 0.
- AC-5 `node --test test/cli/show.test.ts`: exit 0; tests 6, pass 6, fail 0.
- AC-6 `node --test test/job/usage.test.ts`: exit 0; tests 13, pass 13, fail 0.
- AC-7 `node --test test/runtime/pi-contract.test.ts`: exit 0; tests 22, pass 22, fail 0, the vendor copy of Pi 1.5.1
  included ("the contract passes the real types of Pi 1.5.1 in the vendor copy").
- `node --test test/runtime/pi-api.test.ts`: exit 0; tests 45, pass 45. `node --test test/runtime/hook-set.test.ts`:
  exit 0; tests 3, pass 3.
- The scans and the suites near the change, in one run (`node --test --test-concurrency=4` of
  `test/structure.test.ts test/fake-engine.test.ts test/s1-spawn.test.ts test/s4-steering.test.ts
  test/job/record.test.ts test/help.test.ts`): exit 0; tests 182, pass 182. The fake engine's jobs
  (`test/cli/spawn.test.ts test/cli/continue.test.ts test/s3-finish-wake.test.ts test/job/finalize.test.ts
  test/cli/old-names.test.ts`, same flags with `--test-timeout=180000`): exit 0; tests 130, pass 130.
- `node --test --test-concurrency=4 test/registry.test.ts test/cli/status.test.ts test/project/seat.test.ts
  test/boundary.test.ts test/integrations/*.test.ts`: exit 1; tests 155, pass 154, fail 1, "the private poller state
  line passes a root of the state at 0710 or 0700 and asks to repair one at 0750" (Open point 1; not run again).
- `npx tsc --noEmit`: exit 0, no output.
- AC-10 `npx biome check --error-on-warnings .`: exit 0. `node adrian-rebuild/tools/check.mjs`: exit 0 ("0 errors").
  `npx biome check --error-on-warnings adrian-rebuild`: exit 0.
- AC-9, the main session's run (protocol step 4): `node adrian-rebuild/tools/gate.mjs --out
  node_modules/.rebuild-review/R-129.gate` → exit 0, of the tree with review round 1's fixes F1–F3: tests 1922, pass
  1922, fail 0 (398.1 s); before them 1916/1916 (405.4 s). The github-doctor test of Open point 1 passes in both.
- AC-8, the main session's run of the same tree: `node adrian-rebuild/tools/fails-before.mjs --out
  node_modules/.rebuild-review/R-129.fails` → exit 0 (below).

## Fails before

The main session's run (protocol step 4, D-146 (7)) of the tree with F1–F3: `node
adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-129.fails` → exit 0; at `HEAD` (`36153af`):
tests 130, pass 100, fail 29, the two F1 tests among them ("R-129: limen stats keeps Not read one line when a
transcript names a model id with a newline, escaped"; "the detail of a job whose transcript names a model id with a
newline keeps the model and unpriced lines one line each"). The run before F1–F3, with the nine changed and new test
files laid over `HEAD`: tests 128, pass 100, fail 27. Three files fail to load: `test/project/model-prices.test.ts` (no
`src/project/model-prices.ts`), `test/runtime/pi-api.test.ts` (no export `piModels`), `test/job/usage.test.ts` (no
export `readOwnEntries`). The failing tests:
  - R-129: a session_start whose catalog's rates equal those of prices.json writes nothing
  - R-129: a session_start writes the catalog's rates of Anthropic's models to the seat's prices.json
  - R-129: limen stats prints unknown for each cost with a model the price file has no rates for, and names it on Not read
  - R-129: limen stats without a price file prints unknown for each cost of an entry and $0.00 for none, naming the file
  - T-01: a coordinator's session_start survives a registry that throws: it sends its message and keeps the failure
  - T-01: a job's session_start survives a catalog whose Anthropic model has no cost, keeping the guard's refusal
  - T-01: a job's session_start survives a registry that throws: the failure is a side failure of its record and a log line
  - T-33: limen stats reads a historical scout record as a row of its role
  - limen stats counts a job of the job archive as a record of its route and role, with its transcript
  - limen stats with sessions but no land prints Lands: none and no cache read per land
  - limen stats without --sessions prints the lands of the records and no coordinator line
  - limen stats: the jobs by route and role, the failures by kind and what was not read, over a project's history
  - limen stats: the lands of the records and the coordinator's sessions, with their tokens, lead time, turns and turns after a land
  - the contract fails Pi types whose catalog model lacks its provider, and names the field
  - the contract fails Pi types whose context lacks the model registry, and names it
  - the contract fails Pi types whose cost holds a rate of another type, on contextFits
  - the contract fails Pi types whose cost tier lacks its threshold, and names the field
  - the contract passes Pi types that fit the adapter
  - the contract passes a catalog model whose cost is any, as Pi's types give it without the schema package
  - the contract passes a union payload whose field one member types, and fails one whose every member's field is any, naming it
  - the cost of a job whose model has no rates in the price file is unknown, and Not read names the model
  - the cost of a job's turn is its tokens at its model's rates, at the tier its call crossed, as the row's last cell
  - the detail of a job adds the cost of its turns and its compaction to its tokens line, at the price file's rates
  - the detail of a job whose model has no rates shows its cost unknown, and the unpriced line names the model and the file

The implementer's run:

The test first: `test/project/model-prices.test.ts` written before `src/project/model-prices.ts`, then
`node --test test/project/model-prices.test.ts` → exit 1; tests 1, pass 0, fail 1:
`Error [ERR_MODULE_NOT_FOUND]: Cannot find module '<repo>/src/project/model-prices.ts' imported from
<repo>/test/project/model-prices.test.ts`. The other changed test files fail at `HEAD` for these reasons, which the
main session's `fails-before.mjs` run (AC-8) shows: `test/job/usage.test.ts` and `test/runtime/pi-api.test.ts` import
`readOwnEntries` and `piModels`, which `HEAD` lacks; `test/hook/communication.test.ts`'s new tests find no
`prices.json`; the stats and show goldens lack the cost; the contract's new tests pass a fixture without
`modelRegistry`, which `HEAD`'s adapter does not declare.

F1 of review round 1 (Decision 5), test first: the two new tests written before `shownField` was applied, then
`node --test --test-name-pattern="newline" test/cli/show.test.ts test/cli/stats.test.ts` → exit 1; tests 2, pass 0,
fail 2. Both fail on the split line, with the newline raw in the model id (`<tmp>` for the plant's temporary folder):

```text
✖ the detail of a job whose transcript names a model id with a newline keeps the model and unpriced lines one line each
  +     '  model pi-claude/claude',
  +     '  unpriced 2 entries: no rates for claude'
  +   true
✖ R-129: limen stats keeps Not read one line when a transcript names a model id with a newline, escaped
  +     'Not read: the cost of 1 entry: no rates for claude'
  +   true
```

The `true` is "a line starts with `forged`", the rest of the model id on a line of its own. That run's expectations
wrote the escape as `\u000a`; `shownField` writes a newline as JSON does, `\n`, so after the fix the expectations were
corrected to `\n` (`claude\nforged: line` as two characters), which the lines above fail as well. After the fix the
same command → exit 0; tests 2, pass 2. F2 and F3 change no mechanism: F2 splits tests that passed into tests that
pass, F3 changes a comment.

## Deviations from the ticket

1. Change 3 says a failure "is recorded in the session's log line and named by `limen status`". A coordinator's
   session has no log of Limen's, so the reading here follows T-01 for a job (its record's `sideFailures` and its log,
   which `limen show` and `limen status --all` name) and T-32 (4) for a coordinator (the refusal file of its process,
   which `limen status` names as `Coordinator process <pid>, <time>: a Limen hook refused the model prices were not
   recorded: …`). That file holds a process's newest refusal, so a later guard refusal of the same process replaces a
   price failure and the other way round. A guard's refusal of the registry is kept the same way, not by `recorded`'s
   path, which in a job would end it `failed`, kind `engine-error` (T-32 (4)); the ticket's best-effort rule wins for
   this side channel.
2. Change 4 prices "the model its route names"; a compaction or a branch summary names none. Pi makes a compaction's
   call with the session's model (`pi-coding-agent@1.5.1/dist/core/agent-session.js`, `_runDefaultCompaction`), so such
   an entry takes the session's model, the last `model_change` or assistant message before it in its file; a `usage`
   entry (Pi's cache warm) names its own. With none before it, the entry is unpriced ("the session named no model"), so
   a job whose transcript compacted is not `unknown` by that alone. Decision 3's "per assistant entry" is read as "one
   call per entry", which a compaction also is.
3. "The reason on the section's note line": in `limen stats` the reasons go on the existing `Not read` line, the
   report's one note line, which already names each part it could not read (D-073), once for all sections; in
   `limen show` a new `unpriced` line under `tokens`.
4. Change 2's contract cannot check a cost's fields on the vendor copy: pi-ai types `ModelCost` as `Static<typeof
   ModelCostSchema>` from `@earendil-works/pi-schema`, which the vendor copy does not hold (stage 5 allows no network to
   fetch it), so the type is `any` there. The contract requires the field `cost` and checks its fields and its tiers'
   wherever the type resolves (the fixture's tests do), and `piModels` checks them at run time; the precedent is
   typebox's tool input (`piBashInput`, R-047 Decision 11). `getAll`, `provider` and `id` resolve and are checked.
5. Files beyond `## Change`: `src/job/record.ts` (`recordSideFailure`, Deviation 1), `src/job/view.ts` (the
   `unpriced` line in the terminal view), `test/fake-engine.mjs` (Pi gives every context a registry; without it every
   fake job's session start would record a side failure), `test/runtime/hook-set.test.ts` (its coordinator session
   start ran without a test seat, so the hook would have written the account's own `~/.limen/prices.json`), and
   `test/runtime/pi-api.test.ts` (the new guard's tests, T-32's Check).
6. `projectStatistics` takes the price file's path as a third parameter, the seat's by default, so the in-process
   tests of `test/job/statistics.test.ts` never read the account's `~/.limen` (`LIMEN_HOME` is read only in test mode).
7. A cost is written `$1,836.13`, with a thousands separator, for `$N.NN`.
8. A catalog with no `anthropic` model writes `models: {}` when the file differs ("the file stays empty", `## Risk`),
   so every cost then reads `unknown` with the model named.
9. Decision 5 (F2) names two tests to split; `test/project/model-prices.test.ts`'s test of a missing and a damaged
   price file combined two reasons as well, so it is split by the same rule (T-29 (3)). F1 escapes the requested
   model of `limen show`'s `model` line too, which comes from the record, not the session file, so the whole line
   stays one line; an ordinary id reads the same.

## Unmeasured

- That Pi's real registry under the bridge gives the `anthropic` models with their rates, that a coordinator's and a
  job's session start write `~/.limen/prices.json` on the seat, and that `limen stats` shows a coordinator turn's
  cost above zero: seat step 5.18 (`plan.md` → `## Deployment`), unmeasured here. No M-NN of `plan.md` →
  `## Measurement` measures cost itself; the cost stands beside M-03, M-04 and M-07's tokens in `limen stats`.

## Open points

1. Not a finding (`ticket.md` → Decision 4, settled by the main session: a run outside `gate.mjs` on this laptop is no
   evidence of a failure, as the plan records since R-007; the main session's gate decides). In a direct run outside
   the gate's environment, with `TMPDIR` unset so
   `os.tmpdir()` was `/tmp` (mode 1777, owner root), `test/integrations/github-doctor.test.ts` → "the private poller
   state line passes a root of the state at 0710 or 0700 and asks to repair one at 0750" failed once. The run's
   output was filtered to the summary lines, so the assertion text was not kept. Read, not run: its `seat` fixture
   makes the state below `tmpdir()`, and `checkPollerState` passes only when `safeParents` finds no parent writable by
   group or others (`src/integrations/github-doctor.ts`, `(entry.mode & 0o022) !== 0` → false), which `/tmp` is; the
   gate and `fails-before.mjs` run with the private `TMPDIR` of `gate-env.mjs` for this reason
   (`adrian-rebuild/tools/fails-before.mjs`, the comment on R-018 open point 3). The test runs
   `src/integrations/github-doctor.ts`, `src/lock.ts` and `seat/units.ts`; this change touches none of the code it
   runs (`src/job/record.ts`, which `herdr.ts` imports, gains a function the test never calls).
2. The price file is the agents' account's, so a job can write it as it can `usage.json`; the next session start
   rewrites it when its rates differ from the catalog's. It only measures.
3. `limen stats`'s help line still reads "jobs by route and role, tokens and lead time per land"; it stays true, and
   the generated help and its golden are unchanged.
