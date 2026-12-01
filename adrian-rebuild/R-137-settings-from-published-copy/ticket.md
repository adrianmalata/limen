<!-- PL: Ticket R-137 (wydzielony z R-133 przez sesję pod D-183, D-185): ustawienia czytane są z kopii opublikowanej:
`limits.json` i przełączniki modułów (polecenia, pomoc, wrapper joba, `setUpJob`, keeper, poller GitHuba), limit linii
`test/` z wizji kopii; komunikaty `MODULE_OFF` i `LIMITS_UNREADABLE` wskazują plik kopii i kanał właściciela;
`limen migrate --dry-run` raportuje pliki właściciela, które w checkoucie różnią się od kopii; workspace bez Gita kończy
się kodem 4. Napisany 1.12 w dzień (`limen-rebuild-62`). Stan: `ready (D-185)`, po R-133 i R-126. -->
# R-137 Settings come from the published copy

## Problem

Every setting Limen reads from a project file reads the agents' checkout: `limits.json` with the module switches and
the wrapper's limits, and the test-line cap of `spec/vision.md`, so a job that writes the checkout can switch modules on
or raise its own limits (A-011 (a), T-03, z. 16).

Sources (each quoted as decided):
- T-03: "**Settings** (anything that affects agents or limits) come only from the owner files of the published copy
  (`limits.json`, `routes.json`) and from root-owned seat files; an environment variable never overrides them".
- A-011 (a) (as in R-133); D-181 (3): no copy is exit 4, a workspace without Git included, no fallback to the checkout.
- The note on R-133 in `## Tickets`: "the GitHub poller's account reads it (step 5.17); the test-line cap reads the
  copy's vision until R-062's `testLineCap`"; "the texts that say 'an edit applies to running jobs too' change; a
  migration report per project of the owner files whose checkout text differs from the copy, before the readers
  switch".

Facts at `6b8f598` (`evidence/inventories/R-133.md` sections 1, 2, 4–8, 10; checked by the main session):
- `plantLimits` and `limitsText` read `.agents/limen/limits.json` at the caller's root (`src/project/limits.ts:45-81`);
  callers: `modulesOn` (`src/project/modules.ts:38-40`), `limitMs`/`limitCount` with the default root
  `LIMEN_CONTEXT_ROOT` (`limits.ts:30-37`, the wrapper at `src/runtime/wrapper.ts:60`, `:299`, `:349`), `setUpJob`
  (`src/runtime/job-setup.ts:24-39`), the help marks and module commands (`src/main.ts:107-128`), `requireJobModules`
  (`src/runtime/roles.ts:128-136`), the keeper packet (`src/commands/keeper.ts:58-61`), `ownHooks`
  (`src/runtime/hook-set.ts:42-47`), the poller's `planned` (`src/integrations/github-poller.ts:897-923`).
- `landTestCap` reads `git show HEAD:spec/vision.md` of the target (`src/job/landing.ts:633-667`); its refusal says "ask
  Adam to raise the cap" (`:664`).
- `MODULE_OFF` (`src/project/modules.ts:55`) and `LIMITS_UNREADABLE` (`limits.ts:79`) name the checkout's file.
- `limen migrate --dry-run` prints per-project lines (`src/job/migration.ts:306-316`).
- R-126 (`ready`) makes the doorbell's seat tool grant the poller read on the checkout's `limits.json`
  (`R-126-doorbell-setup-typescript/ticket.md:77-79`); `docs/remote.md:143` tells the owner to grant it.
- A workspace's module step reads the folder's limits file (`src/registry.ts:1086-1088`; `docs/setup.md:163`).

## Change

1. `limitsText` reads `limits.json` from `promptRoot` of the project root (R-133), so every caller above reads the
   copy; the wrapper's and `setUpJob`'s reads go through the same function; the poller computes the copy from each
   project's real path. No reader falls back to the checkout.
2. `landTestCap` reads `spec/vision.md` from the copy until R-062's setting; its refusal names the owner, not a person.
3. `MODULE_OFF` and `LIMITS_UNREADABLE` name the copy's file and say the owner changes it through the owner channel's
   `land-owner`; `next` stays null until R-068.
4. The migration report: `limen migrate --dry-run` prints, per project, each owner file (D-181 (6)) and `spec/build.md`
   whose checkout text differs from the copy, and the module switches that are on only in the checkout, so Adrian sees
   what the switch turns off; a fixture where each differs.
5. Workspaces: `limen workspace init`'s module step and a workspace's spawn end with R-133's `NO_PUBLISHED_COPY`; their
   tests assert it; `docs/setup.md` says a workspace without Git has no published copy (D-181 (3)).
6. The poller's grant on the checkout's `limits.json` goes from R-126's seat tool and `docs/remote.md`; the copy is
   world-readable.
7. Texts: `src/project/limits.ts`, `src/project/modules.ts`, `src/config.ts`, `src/project/git.ts` and
   `src/runtime/hook-set.ts` comments; `docs/jobs.md` (an edit reaches running jobs once published), `docs/setup.md`,
   `docs/remote.md`, `docs/seat/README.md`, `docs/seat/agent-setup.md`, `docs/groups.md`, `docs/picture.md`,
   `CONTRIBUTING.md`, `README.md`: a module is switched on in `limits.json` through the owner channel; `limen init`'s
   last line.
8. Tests: `test/project/limits.test.ts` and `test/project/modules.test.ts` (from the copy while the checkout says
   otherwise; the messages), `test/runtime/wrapper.test.ts` (a limit changed by `republish`), `test/cli/keeper.test.ts`,
   `test/cli/land-refusals.test.ts` (the cap from the copy), `test/cli/migrate.test.ts` (the report),
   `test/cli/workspace.test.ts`, `test/cli/github.test.ts` (the poller's switch from the copy), `test/help.test.ts`.

## Out of scope

- `routes.json` and `testLineCap` as settings (R-062); `limen ask --kind request` as `next` (R-068); the start gate in
  the agents' home (D-052 (3), not an owner file).

## Acceptance

- AC-1: `node --test test/project/limits.test.ts test/project/modules.test.ts test/runtime/wrapper.test.ts test/cli/keeper.test.ts` → exit 0.
- AC-2: `node --test test/cli/land-refusals.test.ts test/cli/migrate.test.ts test/cli/workspace.test.ts test/cli/github.test.ts test/help.test.ts` → exit 0.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-137.fails` → exit 0, its run in
  `outcome.md` → `## Fails before`.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-137.gate` → exit 0.
- AC-5: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-6: `git grep -n 'ask Adam\|applies to running jobs too' -- src docs` → exit 1.
- AC-7 (judgment): no setting comes from a file a job can write; the report shows Adrian every owner-file difference
  before the switch.

## Migration

Nothing on disk changes form. Before the deployment, `limen migrate --dry-run` on the seat lists each owner file and
switch that differs from the published `main`; step 5.1 commits such direct edits before the last hand push.

## Risk

- A module switched on only by a direct checkout edit (step 4.9) is off after the switch unless that edit was
  published; the report names it first.

## Rollback

`git revert $(git log --format=%H --grep='^R-137:' adrian-rebuild --)`; nothing on disk changes.

## Decisions

Settled when the ticket was written (2026-12-01, by day, `limen-rebuild-62`), each by the session under D-183 (D-185):
1. R-137 depends on R-126 too, so it removes the grant from R-126's seat tool rather than racing it.
2. The report is part of `limen migrate --dry-run`, which already reports per project.
