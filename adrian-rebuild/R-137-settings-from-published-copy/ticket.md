<!-- PL: Ticket R-137 (wydzielony z R-133 przez sesję pod D-183, D-185): ustawienia czytane są z kopii opublikowanej:
`limits.json` z limitami i przełącznikami modułów (jedno miejsce odczytu, `limitsText`, przez `promptRoot` z R-133),
limit linii `test/` z wizji kopii; komunikaty `MODULE_OFF` i `LIMITS_UNREADABLE` wskazują plik kopii i `land-owner`;
`limen migrate --dry-run` raportuje pliki właściciela i przełączniki, które w checkoucie różnią się od kopii albo, bez
kopii, od HEAD; workspace bez Gita kończy się kodem 4; poller nie dostaje już praw do `limits.json` checkoutu. Napisany
1.12 w dzień, fakty odświeżone 3.12 w nocy na `7c66f7d` (decyzje 3–9); decyzje 10–12 to poprawki po dwóch rundach
recenzji i przywrócenie R-126 w kroku 5.17. Stan: `done`. -->
# R-137 Settings come from the published copy

## Problem

Every setting Limen reads from a project file reads the agents' checkout: `limits.json` with the module switches and
the wrapper's limits, and the test-line cap of `spec/vision.md`, so a job that writes the checkout can switch modules on
or raise its own limits (A-011 (a), T-03, z. 16).

Sources (each quoted as decided):
- T-03: "**Settings** (anything that affects agents or limits) come only from the owner files of the published copy
  (`limits.json`, `routes.json`) and from root-owned seat files; an environment variable never overrides them".
- A-011 (a): "Files that feed prompts (vision, styleguide, `.agents/limen/**`, board sections, test-line cap) are read
  from the published copy, maintained by the owner channel after each publication in a directory the agents can only
  read." D-181 (3): no copy is exit 4, a workspace without Git included, no fallback to the checkout.
- D-185 (1): R-137 "Settings come from the published copy" (`limits.json` and every switch and limit reader, the
  poller, the test-line cap, the messages, the migration report in `limen migrate --dry-run`, the workspace's exit 4).
- The note on R-133 in `## Tickets`: "the GitHub poller's account reads it (step 5.17); the test-line cap reads the
  copy's vision until R-062's `testLineCap`"; "the texts that say 'an edit applies to running jobs too' change; a
  migration report per project of the owner files whose checkout text differs from the copy, before the readers
  switch".
- Step 5.1: "before that push, owner-file edits made directly in a checkout (4.9) are committed, and `limen migrate
  --dry-run` lists none left (R-137)"; the owner channel's `install` makes the copies after that push (step 5.0, R-133).
- R-135: owner files change only through the owner channel's `land-owner` (`docs/setup.md` → Owner files).

Facts at `7c66f7d` (`evidence/inventories/R-133.md` sections 1, 2, 4–8, 10; checked again by the main session):
- One reader: `limitsText(root)` reads `join(root, PLANT_LIMITS)` (`src/project/limits.ts:85-95`), through
  `plantLimits` (`:59-77`) and `limitMs`/`limitCount`, whose default root is `LIMEN_CONTEXT_ROOT` (`:41-51`). Its
  callers: `modulesOn`/`moduleOn`/`requireModule` (`src/project/modules.ts:38-58`), the help marks (`src/main.ts:111`),
  the context message (`src/runtime/context-message.ts:208`), the coordinator's hook set
  (`src/runtime/hook-set.ts:45-57`), `setUpJob` (`src/runtime/job-setup.ts:25-36`), the wrapper's tool cap
  (`src/runtime/wrapper.ts:59`), the stalled-tool limit (`src/runtime/stalled-tool.ts:28`), the wake grace
  (`src/job/wake-delivery.ts:20`), the handoff hook (`hook/handoff.ts:3`, `:130`), the keeper (`src/commands/keeper.ts:93`)
  and the GitHub poller (`src/integrations/github-poller.ts:987`).
- R-133's `promptRoot(projectRoot)` (`src/project/published-copy.ts:126-134`) gives the copy's link for the project's
  real path, or throws `NO_PUBLISHED_COPY` (exit 4) naming the link and step 5.1's install.
- `landTestCap` reads `git show HEAD:spec/vision.md` of the target (`src/job/landing.ts:735-765`); its refusal says "or
  ask Adam to raise the cap" (`:763`).
- `MODULE_OFF` (`src/project/modules.ts:55-56`) and `LIMITS_UNREADABLE` (`src/project/limits.ts:93`) name
  `.agents/limen/limits.json`, the checkout's; `limen migrate`'s report has a modules line (`src/job/migration.ts:314`,
  `reportLines` `:762`).
- `seat/github-setup.ts` grants the poller `--x` on each project's `.agents/` and `.agents/limen/` and `r--` on its
  limits file (`grantsOf`, `:362-395`, "the rights of R-044 OP 9"), and names projects without one; `docs/remote.md:141`
  tells the same.
- AC-6's `git grep` finds three lines at `7c66f7d`, each one this ticket removes: `docs/jobs.md:224`,
  `src/job/landing.ts:763`, `src/project/limits.ts:13`.

## Change

1. `limitsText` reads `limits.json` at `promptRoot` of the project root (R-133), so every caller above reads the copy,
   the wrapper's, `setUpJob`'s, the hooks' and the poller's reads included; no reader falls back to the checkout, and
   no copy is `NO_PUBLISHED_COPY` (exit 4), handled where R-133 handles it for the prompt readers.
2. `landTestCap` reads `spec/vision.md` from the copy until R-062's setting; its refusal names the owner and the owner
   channel's `land-owner`, not a person.
3. `MODULE_OFF` and `LIMITS_UNREADABLE` name the copy's file and say the owner changes it through the owner channel's
   `land-owner`; `next` stays null until R-068.
4. The migration report: `limen migrate` (and `--dry-run`) prints, per project, each owner file (`isOwnerPath`) and
   `spec/build.md` whose text in the checkout's worktree differs from the copy, or, while the project has no copy,
   from the checkout's `HEAD` (what step 5.1's last hand push publishes), saying which it compared with, and each module
   switch that is on only in the checkout; nothing when none differs.
5. Workspaces: `limen workspace init`'s module step and a workspace's spawn end with R-133's `NO_PUBLISHED_COPY`; their
   tests assert it; `docs/setup.md` says a workspace without Git has no published copy (D-181 (3)).
6. The poller's rights on the checkout's `.agents/`, `.agents/limen/` and limits file go from `seat/github-setup.ts`
   (and its note of projects without a limits file) and from `docs/remote.md`; the copy is world-readable.
7. Texts: the comments of `src/project/limits.ts`, `src/project/modules.ts`, `src/config.ts`, `src/project/git.ts` and
   `src/runtime/hook-set.ts` where they say the checkout; `docs/jobs.md` (an edit reaches running jobs once published),
   `docs/setup.md`, `docs/remote.md`, `docs/seat/README.md`, `docs/seat/agent-setup.md`, `docs/groups.md`,
   `docs/picture.md`, `CONTRIBUTING.md`, `README.md`: a module is switched on in `limits.json` through the owner
   channel's `land-owner`; `limen init`'s last line.
8. Tests: `test/project/limits.test.ts` and `test/project/modules.test.ts` (from the copy while the checkout says
   otherwise; the messages; no copy), `test/runtime/wrapper.test.ts` (a limit changed by `republish`),
   `test/cli/keeper.test.ts`, `test/cli/land-refusals.test.ts` (the cap from the copy), `test/cli/migrate.test.ts` (the
   report, against the copy and against `HEAD`), `test/cli/workspace.test.ts`, `test/cli/github.test.ts` (the poller's
   switch from the copy), `test/seat/github-setup.test.ts` (no right on the limits file), `test/help.test.ts`.

## Out of scope

- `routes.json` and `testLineCap` as settings (R-062); `limen ask --kind request` as `next` (R-068); the start gate in
  the agents' home (D-052 (3), not an owner file).

## Acceptance

- AC-1: `node --test test/project/limits.test.ts test/project/modules.test.ts test/runtime/wrapper.test.ts test/cli/keeper.test.ts` → exit 0.
- AC-2: `node --test test/cli/land-refusals.test.ts test/cli/migrate.test.ts test/cli/workspace.test.ts test/help.test.ts test/seat/github-setup.test.ts` → exit 0.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-137.fails` → exit 0, its run in
  `outcome.md` → `## Fails before`.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-137.gate` → exit 0 (it runs
  `test/cli/github.test.ts` in its private `TMPDIR`, which that file needs, R-058 `outcome.md` → Open point 1).
- AC-5: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-6: `git grep -n 'ask Adam\|applies to running jobs too' -- src docs` → exit 1.
- AC-7 (judgment): no setting comes from a file a job can write; the report shows Adrian every owner-file difference
  before the switch.

## Migration

Nothing on disk changes form. Before the deployment's step 5.1, `limen migrate --dry-run` on the seat lists each owner
file and switch that differs from the checkout's `HEAD` (no copy exists yet); step 5.1 commits such direct edits before
the last hand push, and the owner channel's install then makes the copies from it.

## Risk

- A module switched on only by a direct checkout edit (step 4.9) is off after the switch unless that edit was
  published; the report names it first.
- The workspace module cannot be switched on, since a workspace has no Git and so no published copy (D-181 (3)).

## Rollback

`git revert $(git log --format=%H --grep='^R-137:' adrian-rebuild --)`; nothing on disk changes; the reverted readers
take the checkout again, and the poller then needs its right on the limits file back (rerun `seat/github-setup.ts`).

## Decisions

Settled when the ticket was written (2026-12-01, by day, `limen-rebuild-62`), each by the session under D-183 (D-185):
1. R-137 depends on R-126 too, so it removes the grant from R-126's seat tool rather than racing it.
2. The report is part of `limen migrate --dry-run`, which already reports per project.

Settled at protocol step 2 (2026-12-03, in the night, at `7c66f7d`), each by the session under D-183 and D-186:
3. The facts are `7c66f7d`'s: the cited places moved since `6b8f598` without changing what they say; three more
   readers go through `limitsText` (the stalled-tool limit, the wake grace of R-132, the handoff hook of R-052), so the
   one change in `limitsText` covers them.
4. One place reads the file (`limitsText` through `promptRoot`), so no caller can read the checkout by mistake (T-25
   (1)); the wrapper's `LIMEN_CONTEXT_ROOT` still names the project root, from which `promptRoot` finds the copy.
5. The report compares with the checkout's `HEAD` while no copy exists, since step 5.1 runs it before the owner
   channel's install makes the copies, and the last hand push publishes `HEAD` (D-182 (4)); with a copy it compares
   with the copy. Rejected: refusing the report without a copy, which would leave step 5.1 without it.
6. The test-line cap reads the copy's `spec/vision.md` as a file, not `git show HEAD:` of the target, since the copy is
   the published tree, while the target's `HEAD` can hold a hand commit of `spec/vision.md` that publication holds
   back as `owner-files`.
7. The poller's three rights on the checkout go, since it reads the copy, which every account reads (R-055's 0755 and
   0644); its other rights stay.
8. AC-2 leaves out `test/cli/github.test.ts`, which needs the gate's private `TMPDIR` (R-058's Open point 1); the gate
   (AC-4) runs it, and Change 8 still names its test.
9. A new TypeScript file, if the report needs one, gets a basename no tracked file has (D-189; `owner-drift` is free at
   `7c66f7d`); no job record or claim gains a field.

Review round 1 (2026-12-03, in the night): `PASS` with five notes (`review.md`); the implementer's deviations 1–7
accepted (among them `src/project/owner-drift.ts`; the help with no copy marks every module off and exits 0; a running
job whose copy goes ends `failed`, kind `internal`; land without a copy exits 4); Decision 4's "one place" is the one
reader of a setting, while the report reads owner files' texts as data to compare (note 2, no change). The fixes, by
the session under D-183 and D-186:
10. F1: `noPublishedCopy` tells a workspace from a Git project without running git (by an entry `.git` at the root,
    taken with `lstat`), so the poller's and the alerts' accounts run no git in the worker's checkout and never call a
    Git project a workspace; tested. F3: the group module's and the research spawn's messages
    (`src/job/spawning.ts`, `src/job/group-control.ts`) name the published copy's limits file and the owner channel's
    `land-owner`, and `NO_PUBLISHED_COPY` says the copy holds the settings too (`src/project/published-copy.ts`); their
    tests follow. F4: the migrate test of the copy report is split, one mechanism each (the clean run, the file drift,
    the switch drift). F5: `docs/setup.md` → Adjacent-repository workspaces says the module cannot be switched on
    until a workspace has a published copy, instead of listing steps that cannot succeed.
11. The fix round's `BLOCKED` (2026-12-03, about 06:35), settled by the session under D-183 and D-186: `check.mjs`
    failed because the main session's rewrite of plan step 5.17 had dropped "(R-126)", which R-126's `Seat` column
    needs; the step names R-126 again (option 1: 5.17 still checks R-126's setup tool, only the limits-file right went).
    The implementer's four fixes were done; nothing was left for it.

Review round 2 (2026-12-03, in the night): `PASS` with five notes (`review.md`); notes 1–3 are the main session's text
fixes; note 5 no change. The last round of fixes, by the session under D-183 and D-186:
12. F6: the migrate test of the report without a copy is split as F4 split the copy report's, one mechanism each (the
    file drift against `HEAD`, the switch drift against `HEAD`). F7: the `src/project/modules.ts` header sentence on
    the refusals that need a module is rewritten to parse.
