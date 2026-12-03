<!-- PL: Ticket R-147 (A-025, A-094, E-3, D-166, D-205): naprawa etapu 5 znaleziona przy wdrożeniu a0.5.1. Job startuje
Pi bez `--no-approve`, więc Pi 1.5.1 czyta swój magazyn zaufania `trust.json` i przy samym odczycie zakłada blokadę
`trust.json.lock` w folderze agenta jobów, który należy tylko do roota; job pada po 3 s z EACCES, zanim zacznie turę.
Zmiana: argv joba dostaje `--no-approve` jak argv koordynatora, z testem, który pada przed zmianą. Stan: napisany 3.12
przez `limen-rebuild-71`, gotowy do implementacji przez `rebuild-implementer`; po nim tag a0.5.2. -->

# R-147 A job starts Pi with `--no-approve`, so Pi reads no trust store in root's job agent folder

## Problem

Seen on the seat at a0.5.1 (`plan.md` → `## State` → "`limen-rebuild-71`", D-205): the scratch project's first job,
`2026-12-03-f001-notes-quote-two-project-rul-93096835` (worker, route `pi-claude` / `claude-opus-5-5` / `low`), failed
3 s after its start with 0 tool calls and no commit: `EACCES: permission denied, mkdir
'/opt/limen-engine/pi-agent/trust.json.lock'`. The coordinators, started by the start tool, run turns.

Facts at `51c754e` (Pi 1.5.1 is `adrian-rebuild/input/vendor/pi-coding-agent/package/dist/`):
1. Pi resolves project trust in `main.js:633-652`: `projectTrusted = shouldResolveProjectTrust ? false :
   (cachedProjectTrust ?? parsed.projectTrustOverride ?? trustStore.get(cwd) ?? !hasTrustRequiringResources)`, with
   `trustStore = new ProjectTrustStore(agentDir)`. With no override, `trustStore.get(cwd)` runs; with trust-requiring
   resources in the cwd, `resolveProjectTrusted` reads the same store (`main.js:660-679`).
2. `ProjectTrustStore.get` → `getEntry` takes the store's lock for a read too (`core/trust-manager.js:177-187`):
   `acquireTrustLockSync` makes the agent folder (`mkdirSync(trustDir, { recursive: true })`) and takes
   `proper-lockfile`'s `lockSync` with `lockfilePath: <agent folder>/trust.json.lock` (`:112-140`), a folder made
   in the agent folder.
3. `--approve` / `-a` sets `projectTrustOverride` to true and `--no-approve` / `-na` to false (`cli/args.js:229-234`);
   either one skips `trustStore.get` (fact 1).
4. The coordinator's argv has `--no-approve` (`src/runtime/coordinator-session.ts:85`); a job's has not
   (`src/runtime/engine.ts:165`), whose comment (`:161-164`) relies on E-3's "without `--approve`, JSON mode resolves
   trust to untrusted", which holds for the value but not for the read under a lock.
5. The job agent folder is root's alone (D-166, `src/platform/job-agent-folder.ts`; R-143 made only `auth.json` a
   link out of the tree), so the lock's `mkdir` fails for the agents' account.
6. Only `pi mcp` (the subcommand, `extensions/mcp/cli.js:165`) reads the trust store elsewhere; no job runs it.

Rules: z. 1 (a job that cannot start is a failure the deployment must not hide), A-025 and E-3 (a job's worktree
`.pi/` stays untrusted), A-094 and D-166 (what a session loads stays root's), T-01, T-02, D-179 (2), D-205.

## Change

1. `src/runtime/engine.ts`, `argvFor`: the job's argv carries `--no-approve` beside `--offline` and
   `--no-extensions`, for every role and route; the comment says why (fact 1-2: with no override Pi reads the trust
   store under a lock in the agent folder; the override keeps the worktree's `.pi/` untrusted, as the coordinator's).
2. Test first, failing at `51c754e`: in `test/runtime/engine.test.ts`, every role's argv on both routes holds
   `--no-approve` and no `--approve`/`-a`.
3. An inventory, read-only, in `outcome.md` → `## Pi's writes in the agent folder`: each file or folder Pi 1.5.1 and
   the bridge 5.0.3 (vendored) create or write below the agent folder on a job's path in `--mode json` with the job's
   argv (`--offline --no-extensions --no-approve --session-dir … --tools … --no-skills`, extensions by path, the
   bridge's settings `["project"]`), each with `file:line` and whether it runs before or during the first turn. Known
   from the sources: `auth.json` (a link since R-143), `trust.json` (skipped by this change), `models-store.json`,
   `crashes.json` (`core/crash-log.js:7-8`), `settings.json` (`core/settings-manager.js`), `tmp/extensions`
   (`core/package-manager.js:87`). Any write on that path that is not skipped and would fail on a root-owned folder is
   `BLOCKED: <the write, file:line>` before the change is finished, since it is a decision of its own.

## Out of scope

- A contract test that runs Pi's own trust resolution on the agent folder's layout: R-144 (stage 6, D-203), whose
  scope this decision widens to the trust store (D-205).
- Any other write the inventory finds: reported as `BLOCKED`, not fixed here.
- The engine facts in `plan.md` (E-3's amendment is the main session's, D-205).

## Acceptance

- AC-1: `node --test test/runtime/engine.test.ts` → exit 0.
- AC-2: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-147.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-3: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-147.gate` → exit 0.
- AC-4: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-5: `git grep -n -e '"--no-approve"' -- src/runtime/engine.ts` → exit 0 (exit 1 at `51c754e`).
- AC-6 (judgment): `outcome.md` → `## Pi's writes in the agent folder` lists each write with `file:line`, and none on
  a job's path before or in its first turn would fail on a root-owned agent folder once `--no-approve` is passed.

## Migration

No format on disk changes. On the seat: a0.5.2's deployment (0.1, 0.2 with its full SHA, blocks `deploy` and
`before`), then `/reload` in each coordinator pane (0.3), then the scratch project's job again. The engine's install
and its agent folders stay as a0.5.1 made them.

## Risk

- A job that needs the worktree's `.pi/` resources loses them; none should (A-025, E-3), and the coordinator runs so
  already.
- Pi may still write elsewhere in the agent folder during a turn (D-179 (2)); the inventory names it, and the seat's
  next job shows it.

## Rollback

`git revert $(git log --format=%H --grep='^R-147:' adrian-rebuild --)`; on the seat, the deployment of a0.5.1.

## Decisions

- Decision 1 (2026-12-03, settled by the main session under D-183, on the implementer's `BLOCKED` of Change 3; Adrian
  may overturn it): Pi's attempt to create and lock `models-store.json` in the agent folder at each model refresh
  (`core/models-store.js:30`, `:46-91`; `core/auth-storage.js:40-44`, `:92-98`) fails there with `EACCES` and is
  caught: pi-ai keeps each provider's failure in a list no caller of a job's path reads (pi-ai `models.js:212-222`;
  `core/model-runtime.js:110`; `core/agent-session-services.js:111`), so the job goes on. It is accepted with no
  change: the coordinators run the same code on their own root-owned agent folder and run turns at a0.5.1 (D-205),
  `--offline` never fills the list the store would hold, and the bridge lists `pi-claude`'s models itself. AC-6 reads a
  caught failure with no effect on the job as no failure; `outcome.md` lists the write under "Attempted, fails,
  caught". R-144's contract test (stage 6, widened by D-205) also asserts that a model refresh survives a read-only
  agent folder, and that no `settings.json` lies in either agent folder, since Pi would lock it at every start
  (`core/settings-manager.js:155-158`; the implementer's Open point 1). Rejected: a link of `models-store.json` out of
  the tree as R-143's (a seat-tool change for a list that stays empty), and a patched Pi (no CLI flag passes
  `modelsPath: null`).
