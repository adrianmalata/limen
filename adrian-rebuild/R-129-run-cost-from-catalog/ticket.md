<!-- PL: Ticket R-129 (nowy, D-178 (5)): Limen zna koszt każdego przebiegu w cenach API, do ewaluacji i optymalizacji.
Hook ładowany w koordynatorze i w jobach zapisuje przy starcie sesji cennik modeli Anthropic z katalogu Pi (rejestr
modeli z API rozszerzeń) do `~/.limen/prices.json`; `limen stats` i `limen show` liczą koszt z tokenów każdej tury i
tego cennika (progi, zapis cache jako 1 h), a brak ceny pokazują jawnie. Napisany 1.12 w dzień (`limen-rebuild-59`);
odczytania sesji w `## Decisions`. Stan: `ready` na noc. -->
# R-129 Limen knows each run's API-equivalent cost, priced from Pi's catalog

## Problem

Limen counts each job's and coordinator's tokens by class, but no cost: the bridge writes every answer's cost as 0, so
there is no figure to compare runs, routes or rebuild stages by, which Adrian wants for evaluation and optimization.

Sources (each quoted as decided):
- D-178 (5), Adrian: "ja nie muszę widzieć kosztów w statusline, ale chcę, żeby limen znał koszty, żeby było się do
  czego odnieść przy ewaluacji, optymalizacji"; "a new ticket R-129 … gives Limen the API-equivalent cost of each job
  and coordinator run in `limen stats`, priced from Pi's catalog through the extension API (`modelRegistry`: T-32 (1)
  and D-174, no Pi package and no price table kept by hand, Q-136 option 2's cons)".
- T-32 (1): "The Pi API that Limen uses is declared only in the adapter of T-27; hooks import it from there"; (2) the
  type contract checks the adapter against Pi's real types.
- Gate 2 §2 (Measurement; `plan.md` → `## Measurement`): `limen stats` signals compared before and after on the seat.

Facts at `8becf94`:
- The bridge writes each answer's cost as 0 (`adrian-rebuild/evidence/engine-sources/bridge-5.0.3.md:85`, `:94`); it
  re-homes pi-ai's Anthropic models under provider `pi-claude` with costs zeroed, while the `anthropic` provider's own
  entries keep their prices (`bridge-5.0.3.md:179`, `:191`).
- Pi gives every extension context a `modelRegistry` with `getAll()` and `find(provider, id)` (vendor
  `pi-coding-agent` `dist/core/extensions/types.d.ts:245`, `dist/core/model-registry.d.ts:27-29`); a model's `cost`
  holds `input`, `output`, `cacheRead`, `cacheWrite` per million tokens and optional `tiers` of the same rates with
  `inputTokensAbove` (vendor `pi-ai` `dist/providers/model-schema.d.ts:24-49`).
- pi-ai's `calculateCost` (vendor `pi-ai` `dist/models.js:680-700`): the tier with the highest `inputTokensAbove` below
  the call's input tokens (input + cache read + cache write) replaces the base rates; a 1 h cache write costs 2× the
  input rate; the total is the sum of the four parts. Today's status line prices the bridge's cache writes as 1 h
  (`docs/seat/statusline.ts:35-48`).
- `src/job/usage.ts` is the one reader of Pi's session files: each `SessionEntry` holds its time, kind, tokens by class
  and, for an assistant message, the route that served it (`:52-58`); `usageOf` sums them (`:103`); `tokenLine` prints a
  job's tokens (`:224-233`), used by `limen show` (`src/job/listing.ts:125-127`); `limen stats` sums tokens per route and
  role (`src/job/statistics.ts:50`, `:441-454`, `:541-545`) and per coordinator session (`:391`).
- The seat folder is `seatDir()` = `~/.limen` (`src/project/seat.ts:8-10`, test knob `LIMEN_HOME`); `usage.json` lives
  there (R-059).
- `hook/communication.ts` loads in the coordinator and in every job (`src/runtime/hook-set.ts:21-24`) and handles
  `session_start` (`hook/communication.ts:205-209`); the adapter declares no `modelRegistry` today
  (`src/runtime/pi-api.ts:136-150`).
- Tests: `test/job/usage.test.ts`, `test/job/statistics.test.ts`, `test/cli/stats.test.ts`, `test/cli/show.test.ts`,
  `test/hook/communication.test.ts`, `test/runtime/pi-contract.test.ts`.

## Change

1. `src/project/model-prices.ts` (new), the one module of the price file `~/.limen/prices.json` (`seatDir()`), version
   1: `{ "version": 1, "readAt": <ISO>, "models": { "<model id>": { "input", "output", "cacheRead", "cacheWrite",
   "tiers"? } } }`, rates per million tokens as Pi's catalog gives them; its writer through `src/atomic-write.ts`, its
   reader through `src/boundary.ts`; and `costOf(tokens, rates)`, pi-ai's rule of the facts with every cache write as
   1 h (Decision 2).
2. The adapter: `src/runtime/pi-api.ts` declares the context's `modelRegistry.getAll()` and a model's `provider`, `id`
   and `cost` (with `tiers`), and the type contract (`test/runtime/pi-contract.ts`) assigns Pi's real types to them.
3. The hook: on `session_start`, `hook/communication.ts` reads the registry's models of provider `anthropic` and writes
   the price file when its models or rates differ from the file's, best-effort (T-01: a failure is recorded in the
   session's log line and named by `limen status`, never thrown into the session).
4. The readers: a session entry's cost is `costOf` of its tokens at the rates of the model its route names (the id after
   the provider); `limen show` adds the job's cost to its tokens line, and `limen stats` adds a cost column wherever
   it sums tokens (per route and role, per landed ticket, per coordinator session), each as `$N.NN`. When a priced
   entry's model has no rates in the file, or the file is missing, the figure is `unknown` with the reason on the
   section's note line, never 0 (T-01).
5. Docs: `docs/commands.md` (the cost in `show` and `stats`, its source and its 1 h assumption) and `docs/jobs.md`
   (the price file).
6. Tests: `test/project/model-prices.test.ts` (new): the file's round trip, a missing and an unreadable file, and
   `costOf` against values computed by pi-ai's rule (a tier crossed, cache writes at 2× input);
   `test/hook/communication.test.ts`: `session_start` writes the file from a fake registry, writes nothing when it is
   unchanged, and survives a registry that throws; `test/job/statistics.test.ts`, `test/cli/stats.test.ts` and
   `test/cli/show.test.ts`: the cost of a fixture session, and `unknown` without rates; `test/runtime/pi-contract.test.ts`:
   the contract with the new members.

## Out of scope

- The status line (R-125, which drops its cost part).
- A cost limit or a budget that acts on the cost; this ticket only measures.
- Prices of other providers than Anthropic's catalog.

## Acceptance

- AC-1: `node --test test/project/model-prices.test.ts` → exit 0.
- AC-2: `node --test test/hook/communication.test.ts` → exit 0.
- AC-3: `node --test test/job/statistics.test.ts` → exit 0.
- AC-4: `node --test test/cli/stats.test.ts` → exit 0.
- AC-5: `node --test test/cli/show.test.ts` → exit 0.
- AC-6: `node --test test/job/usage.test.ts` → exit 0.
- AC-7: `node --test test/runtime/pi-contract.test.ts` → exit 0.
- AC-8: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-129.fails` → exit 0, its run in
  `outcome.md` → `## Fails before`.
- AC-9: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-129.gate` → exit 0.
- AC-10: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-11 (judgment): the rates come only from Pi's catalog through the declared adapter, with no Pi package imported
  and no price kept in Limen's code; a missing price never reads as a cost of 0.

## Migration

None: `prices.json` is a new file; no record, job folder or project file changes. Sessions that ran before the file
existed are priced by the rates read at the first session start after deployment (the catalog of the same Pi).

## Risk

- If the `anthropic` provider's models are not in the registry of a bridge-only session, the file stays empty and the
  cost reads `unknown`; step 5.18 checks a coordinator turn's cost on the seat.
- The bridge gives no split of cache writes between 5 min and 1 h; pricing all as 1 h follows today's status line and
  may overstate a run whose writes were 5 min ones.
- A change of pi-ai's pricing rule is not caught by the type contract (D-178, Q-136 option 1's cons, now this ticket's).

## Rollback

`git revert $(git log --format=%H --grep='^R-129:' adrian-rebuild --)`; `~/.limen/prices.json` is then unused.

## Decisions

Settled when the ticket was written (2026-12-01, by day, `limen-rebuild-59`; the main session's readings, none of them
taste):
1. The rates are captured inside Pi, where the catalog is, by the hook that loads in both kinds of session, and kept in
   one seat file that the CLI reads, because `limen stats` and `limen show` run outside Pi and may load no Pi package
   (D-174); adding the work to `communication` needs no new hook name, so no change of the project stub, which R-050
   cuts (D-178 (2)).
2. Every cache write counts as 1 h, as today's status line counts it, since the session files carry no split; the
   assumption is named in the docs.
3. A cost is computed per assistant entry, so a tier applies to the call that crossed it, as pi-ai prices it.
4. Settled by the session under D-183 (D-186's test: answered by the plan, nothing of Adrian's; 2026-12-01, by day,
   `limen-rebuild-63`), on the implementer's `BLOCKED` (a test outside the change failed once in a direct run): not a
   finding of D-029. The plan's correction of R-007's case records that "a test run outside `gate.mjs` on this laptop is
   not evidence of a failure"; this test's fixture sits below `os.tmpdir()`, which outside the gate is `/tmp` (1777),
   a parent that `checkPollerState` refuses by design, so it fails there every time, and the gate and
   `fails-before.mjs` give the tests the private `TMPDIR` of `gate-env.mjs` for that reason. The main session's gate
   run (protocol step 4) decides; R-129 goes on. Rejected: (2) a fix ticket for a test that passes in the gate's
   environment; (3) holding R-129 for a reproduction the plan already explains.
5. Review round 1 (2026-12-01, `review.md` → Round 1; settled by the session under D-183, D-186): fixes F1–F3.
   F1 (note 5, z. 16): a model id read from a session file, which a job can write, is shown through `shownField`
   (`src/boundary.ts`) wherever this ticket prints it (`limen stats`' Not read line, `limen show`'s `unpriced` line)
   and on `limen show`'s `model` line, which prints the same field; a test gives a session whose model id holds a
   newline and checks each line keeps it on one line, escaped; it fails before the fix. F2 (note 3, T-29 (3)): the
   `piModels` test of `test/runtime/pi-api.test.ts` becomes one test per refusal (a tier without its threshold, a
   model with no provider, a list that is not an array), and the `costOfEntries` test of
   `test/project/model-prices.test.ts` one test per reason (no rates for the model, no model named). F3 (T-18): the
   comment of `test/cli/show.test.ts`'s `prices` helper says "project", not "plant".
