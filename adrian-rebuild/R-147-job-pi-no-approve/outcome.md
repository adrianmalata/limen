<!-- PL: Wynik R-147 (szkic implementera, 3.12, przy `4e64cf6`): argv joba ma `--no-approve` obok `--offline`
i `--no-extensions` dla każdej roli i trasy, więc Pi 1.5.1 nie czyta magazynu zaufania pod blokadą w folderze agenta
roota; test E-3 sprawdza to dla 8 ról na obu trasach i padał przed zmianą. Inwentarz zapisów Pi i mostu w folderze
agenta znalazł jeden zapis, który pada i jest łapany (`models-store.json`), przyjęty bez zmian Decyzją 1. Testy zakresu,
`tsc`, Biome i `check.mjs` przechodzą; bramka sesji głównej 2557/2557, `fails-before.mjs` exit 0, recenzja PASS.
Stan: zamknięty. -->

# R-147 outcome

## Done

1. Change 1, `src/runtime/engine.ts` (`argvFor`).
   - A job's argv now starts `--mode json --offline --no-extensions --no-approve`, then `--session-dir <job>/session`.
     The word is pushed for every role and route, before the route words.
   - The comment says why (E-3, E-4, D-205). `--no-approve` keeps the worktree's `.pi/` untrusted, as the
     coordinator's argv does. With no override, Pi reads its trust store under a lock made in the agent folder, which
     is root's alone, so the job would fail first.
2. Change 2, `test/runtime/engine.test.ts`.
   - "E-3: every role's argv on both routes holds --no-approve once and no other trust word" covers all 8 roles of
     `JOB_ROLES`, on `pi-claude` and on `openai-codex`.
   - The trust words it checks are `--approve`, `-a`, `--no-approve`, `-na` and `--auto-approve`. The only one
     allowed is `--no-approve`, once.
   - "E-4: a job's argv holds --offline" keeps the old test's `--offline` check (Deviation 1).
3. Change 3: the inventory below, from the vendored sources, read-only.
   - It found one write below the agent folder that fails there on a job's path: `models-store.json`. Pi catches the
     failure and the job goes on.
   - Decision 1 accepts it with no change, and it is listed under "Attempted, fails, caught".

## Proof

Each command was run from the repository root on the final tree.

| Command | Exit | Tests |
|---|---|---|
| AC-1 `node --test test/runtime/engine.test.ts` | 0 | 13 / 13 |
| `node --test --test-concurrency=4 --test-timeout=180000 --test-force-exit test/runtime/engine.test.ts test/runtime/wrapper.test.ts test/s1-spawn.test.ts test/group-extensions.test.ts test/cli/continue.test.ts test/s4-steering.test.ts test/s8-groups.test.ts test/seat/coordinator.test.ts test/structure.test.ts test/references.test.ts` | 0 | 244 / 244 |
| `npx tsc --noEmit` | 0 | — |
| AC-4 `npx biome check --error-on-warnings .` | 0 | 394 files |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 38 files |
| AC-4 `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| AC-5 `git grep -n -e '"--no-approve"' -- src/runtime/engine.ts` | 0 | line 166; no match at `4e64cf6` |

AC-2 and AC-3 (`fails-before.mjs` and the gate) are the main session's runs.

The implementer's own run before the source change, with the new test in place:
`node --test test/runtime/engine.test.ts` gave exit 1, tests 13, pass 12, fail 1. The failing test was the E-3 test,
with an empty trust-word list for every role and route:

```
✖ E-3: every role's argv on both routes holds --no-approve once and no other trust word
  actual: [ { role: 'worker', route: 'pi-claude', words: [] }, { role: 'worker', route: 'openai-codex', words: [] }, … ]
  expected: [ { role: 'worker', route: 'pi-claude', words: [ '--no-approve' ] }, … ]
```

## Fails before

`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-147.fails` gives exit 0 (the main
session's run). It ran the changed test file at `HEAD` `4e64cf6`: tests 13, pass 12, fail 1, the new "E-3: every
role's argv on both routes holds --no-approve once and no other trust word", whose `actual` holds `words: []` for every
role on both routes.

The gate, the main session's run: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-147.gate`
gives exit 0, tests 2557, pass 2557, fail 0, in 517.0 s.

## Pi's writes in the agent folder

Sources:
- Pi 1.5.1 `adrian-rebuild/input/vendor/pi-coding-agent/package/dist/`; pi-ai and pi-agent-core 1.5.1.
- The bridge 5.0.3 `src/`, from `vanillagreen-pi-claude-bridge-5.0.3.tgz`, unpacked outside the repository.

The seat runs Pi's `dist/bundle/` and the bridge's `bundle/index.js`. Both bundles were spot-checked against these
sources: the trust resolution of `main.js:652`, the trust lock, the models store, and every path the bridge builds in
the agent folder (`piUserDir()`). The job's path is `--mode json` with the job's argv, `PI_CODING_AGENT_DIR` = the job
agent folder, its own `TMPDIR`, and the bridge isolated with root's `claude-bridge.json`. Pi paths below are relative
to `dist/`; bridge paths to `src/`.

### Attempted, fails, caught

- `models-store.json`, before the first turn, at every model refresh (Decision 1: accepted with no change).
  - The write: `core/models-store.js:30` names the file. Its read goes through `FileAuthStorageBackend.withLockAsync`
    (`:46-91`), which writes `{}` when the file is missing and then locks it with a `.lock` folder beside it
    (`core/auth-storage.js:40-44`, `:92-98`). Both fail with `EACCES` in a root-owned folder.
  - The trigger: every refresh reads the store for every built-in provider (pi-ai `models.js:168-169`). Refreshes run
    at `core/model-runtime.js:110` (`ModelRuntime.create`), at `core/agent-session-services.js:111`, and at each
    provider registration (`model-runtime.js:650`, `void this.refresh`), the bridge's included.
  - The catch: pi-ai keeps each provider's failure in an error list (`models.js:212-222`), which neither caller reads
    (`model-runtime.js:110`, `agent-session-services.js:111`). It never becomes a startup error, which would exit at
    `main.js:801-806`.
  - The effect: none on the job. Built-in providers keep their shipped models (`core/remote-catalog-provider.js:69-73`);
    the only loss is pi.dev's extra model list, which `--offline` never fetches. The bridge lists `pi-claude`'s models
    itself (`native-provider.ts:79-102`).
  - Seat evidence: the coordinators run the same code on their own root-owned agent folder (`src/config.ts:523`) and
    run turns at a0.5.1 (D-205).

### Skipped by this change

- `trust.json` and its lock (`core/trust-manager.js:112-140`, `:177-187`).
  - With `--no-approve`, `projectTrustOverride` is `false` (`cli/args.js:232-234`). `shouldResolveProjectTrust` is
    then false, and `main.js:652` stops at `false` before `trustStore.get`.
  - The store's other readers are not on a job's path: the `config` subcommand (`package-manager-cli.js:717`), `pi mcp`
    (`extensions/mcp/cli.js:165`), interactive mode (`interactive-mode.js:4551-4576`), and `core/project-trust.js`,
    which runs only when `shouldResolveProjectTrust` holds.

### Written through the link (R-143)

- `auth.json`: the store exists, so Pi creates nothing (`core/auth-storage.js:40-44`). Pi locks the resolved file, so
  the lock lies beside the store, outside root's tree (`:50-51`, `:92-93`). A token refresh writes through the link
  into the agents' own store.

### Skipped on a job's path

- `settings.json` (`core/settings-manager.js:150-176`).
  - A read locks only when the file exists, and the install does not make it.
  - A write comes only from a setter. `main.js:743-744` calls `setThinkingLevel` without `persist`, so nothing is
    written (`core/agent-session.js:2210-2219`). The device id is written only by a login (`main.js:118`,
    `interactive-mode.js:5409`). Limen's hooks call no setter that persists.
  - A settings write that did run is queued, and its failure is recorded, not thrown (`:430-441`). A recorded error
    becomes a warning only (`core/settings-diagnostics.js:1-5`).
- `crashes.json` (`core/crash-log.js:7-8`, `:24-27`): written only from interactive mode (`interactive-mode.js:1726`,
  `:1743`, `:3695`).
- `tmp/extensions` (`core/package-manager.js:86-91`).
  - Made only for npm or git sources given with `-e` (`:1884`, `:1923`, `:1950`, `:1968-1969`).
  - A job's `-e` values are absolute paths, which `parseSource` treats as local (`:1295-1317`, `:1108-1111`).
  - No settings file names a package: there is no global `settings.json`, and the project's settings are untrusted.
- `npm/` and `git/` (`package-manager.js:1890`, `:1929`, `:1966`): only for `pi install` or packages a settings file
  names; `--offline` stops installs (`:1114-1115`).
- Migrations (`migrations.js:274-281`): each runs only when an old file exists, and the job agent folder holds none.
  `auth.json` exists (`:22-24`); there is no `*.jsonl` (`:76-91`), no `keybindings.json` (`:139-141`), no `tools/`
  (`:160-164`) and no `commands/`. They run before `main.js:652`, so they already passed on the seat.
- `bin/`, Pi's managed fd and rg (`utils/tools-manager.js`): only for the `find` and `grep` tools and for interactive
  mode (`core/tools/find.js:124`, `core/tools/grep.js:61`, `interactive-mode.js:811-812`). Job roles have only read,
  bash, edit, write and finish (`src/runtime/roles.ts:36`, `:38`).
- `sessions/` (`core/session-manager.js:291-300`, `core/sdk.js:77`): with `--session-dir`, every session write goes to
  the job's `session/` (`session-manager.js:650`, `:758-813`). The fallbacks at `sdk.js:75-79` run only when a service
  is not passed, and `main.js` passes them all.
- `pi-debug.log`, `keybindings.json` and `mcp.json`: interactive mode or a login only (`interactive-mode.js:5947`,
  `core/keybindings.js:305`, `core/radius-mcp.js:27`).
- `mcp.log` and `mcp-auth.json` (`extensions/mcp/index.js:270`, `extensions/mcp/oauth.js:50`): built-in extensions load
  only as `builtin:` paths, and `--no-extensions` keeps only the paths given on the command line
  (`core/resource-loader.js:424-425`, `:547-565`).
- The managed install's cleanup (`package-manager-cli.js:25-28`, `:132-141`): it needs `PI_MANAGED_INSTALL_ROOT`,
  which no job's environment holds.
- The bridge's debug and diagnostic logs (`debug.ts:10-13`, `:28-39`, `:92`, `:123`, `:147-148`): only with
  `CLAUDE_BRIDGE_DEBUG=1`, which a job's environment does not pass; every write is caught.
- The bridge's connector cache (`connector-cache.ts:78-81`, `:127-145`, called from `connector-runtime.ts:127`).
  - Connectors are off unless `CLAUDE_BRIDGE_ENABLE_CONNECTORS` or `provider.enableConnectors` is set
    (`connectors.ts:57-68`, `index.ts:561`, `query-options.ts:102`).
  - Root's `claude-bridge.json` sets neither, and the write is caught anyway.

### Read only

- Pi: `models.json` (`core/model-config.js:124-136`), `SYSTEM.md` and `APPEND_SYSTEM.md` (`resource-loader.js:964`,
  `:975`), and the folders of skills, prompts, themes and extensions.
- The bridge: `claude-bridge.json` and `settings.json` (`config.ts:156`, `:326`), `AGENTS*` (`agents-md.ts:79`) and
  `APPEND_SYSTEM.md` (`prompt-context.ts:46`).

### Writes outside the agent folder

- The job's own `TMPDIR`: tool output files (`utils/output-files.js:15-16`), jiti's transpile cache
  (`core/extensions/loader.js:486-489`) and Node's compile cache (`bundle/cli.js`, `enableCompileCache()`).
- The job's Pi session file: the bridge's state, through `pi.appendEntry` (`session-persistence.ts:301`,
  `bridge-state.ts:187`).
- `CLAUDE_CONFIG_DIR` or `~/.claude`: Claude Code's transcripts, through cc-session-io (`session-persistence.ts:568`,
  `:673-675`).
- pi-agent-core writes no file. pi-ai writes only from its own login CLI (`cli.js:26`), which a job does not run.

### During the first turn

No other write below the agent folder. Re-registering the bridge's provider at `session_start` repeats the
`models-store.json` attempt (`model-runtime.js:650`), caught the same way.

## Deviations from the ticket

1. The existing test "E-3: a job's argv holds --offline and neither --approve nor --auto-approve" was replaced by the
   new E-3 test, not kept beside it. Its `--offline` check moved to its own test, "E-4: a job's argv holds --offline",
   since one test checks one mechanism (T-29 (3)).
2. The new test also checks that `-na` and `--auto-approve` are absent, beside `--approve` and `-a`.
3. `--session-dir` is now pushed after `--no-approve`, on its own line. No test depends on the order of the words.
4. No `review-guard.mjs snapshot --git` was taken before this run (the main session's step); `review.md` → Round 1
   records the hand check of the same limits.
5. `docs/jobs.md` (the engine's flags) was brought up to date by the main session after the review's note 1, docs only
   (D-053 (2)).

## Unmeasured

None of M-01–M-13 measures this change. Whether a job starts and runs its first turn on the seat is shown by the
Migration's steps: a0.5.2's deployment, `/reload` in each coordinator pane, then the scratch project's job again. Any
further write Pi may try in the job agent folder during a turn (Risk 2, D-179 (2)) shows there too.

## Open points

1. Carried to R-144 by Decision 1: a `settings.json` in a root-owned agent folder would break every Pi start's settings
   read, since Pi locks the file when it exists (`core/settings-manager.js:155-158`). The `EACCES` would surface only
   as a startup warning, and the global settings would be ignored. R-144's contract test asserts that neither agent
   folder holds one, and that a model refresh survives a read-only agent folder.
