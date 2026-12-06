<!-- PL: Ticket R-165 (T-23, A-072, A-045, T-18, D-224): `limen ticket check` i land odmawiają tablicy `spec/build.md`
różnej od wygenerowanej (z `next: limen spec fix`), land odmawia gałęzi joba, która zmienia `spec/build.md`, a keeper
znika w całości (komenda, rola, trasa, prompty, dokumentacja, testy; `limen keeper` kończy się kodem 2). `limen migrate
--dry-run` wymienia klucz `keeper` w `routes.json` projektu do usunięcia kanałem właściciela. Stan: napisany 5.12 przez
`limen-rebuild-82` z inwentarza `evidence/inventories/R-066.md` (§1.3, §7 część 3) i D-224; noc 6.12 sprawdziła
fakty po R-066 i R-164 przy `f7796c19` i ticket jest `active`. -->

# R-165 `ticket check` and land refuse a board that differs from the generated one; the keeper is cut

## Problem

Sources (`evidence/inventories/R-066.md` §1.3–§1.5 and §7 part 3, read-only at `5756e053`; unchanged at `616b2591`):
- A-072 (Decision: fix): "fixed" and "passes land" are one check; T-23: "`ticket check` (A-072) refuses when the file
  differs from the generated one"; T-23 Check: "a test that `ticket check` refuses a hand-changed or stale
  `spec/build.md`".
- D-181 (5) and gate 2 (owner files): "`land` refuses a job branch that touches them or `spec/build.md`"; the board is no
  owner file, so the refusal is no owner request; `test/cli/land-refusals.test.ts:501-513` says "the board joins the
  refusal only in R-066".
- A-045 and T-18: the keeper goes (`limen spec fix` does its deterministic work, R-066); an old name exits 2 and names
  the new one in `next`.
- D-224 (5), Adrian 2026-12-05: "R-165 (M, `pair`, after R-066): the board check of `ticket check` and land, land
  refusing a job branch that changes `spec/build.md`, the keeper's cut". D-224 (6): the sheet's settled points stand,
  among them the keeper's cut (role, route, prompts, `templates/keeper.md`, two modules, the manual's Spec keeper
  section, tests), `limen keeper …` exiting 2 with `next: limen spec fix`, `limen init` no longer proposing a keeper
  route, `SPECS_ROLES` going, the routes file's `keeper` key named by `limen migrate --dry-run` for the owner channel,
  `docs/groups.md` no longer promising the keeper.
- Today: `landTicketCheck` checks only the tickets a branch adds, changes or moves (`src/spec/ticket-check.ts:126-177`),
  with no board check, and its last line is `fix: limen keeper ${bad} --job ${job}` (`:167-173`); land refuses owner
  files only (`src/job/landing.ts:772-791`); the keeper lives in `src/commands/keeper.ts` and the places of inventory
  §1.3.
- Checked by the night run of 2026-12-06 at `f7796c19`, after R-066 and R-164 (both done) and R-160–R-162, R-157,
  R-156: the facts hold, at moved places. `landTicketCheck` is `src/spec/ticket-check.ts:129`, its keeper line `:175`;
  the keeper's registry entry `src/registry.ts:956`; `SPECS_ROLES` `src/runtime/context-message.ts:67`; `ROUTE_ROLES`
  `src/project/routes.ts:32`; init's proposal `src/project/setup.ts:50`; the role `src/runtime/roles.ts:51`. The eight
  files Change 3 deletes are tracked; AC-5's grep exits 0 at this commit. R-066 gave the board its generator
  (`src/spec/board.ts`) and `boardRefusal` (`src/spec/lanes.ts`), which refuses an uncommitted or prose board before
  any write, and left the keeper's `movedBy: "R-066"` and the markers `removed by R-066 (A-045)` and `removed by R-066
  (A-072)` for this ticket (R-066 Decision (7) (i)); R-162 holds the reviewer's and the writing roles' deadline texts
  in `src/runtime/wrapper.ts`. `adrian-rebuild/tools/seat-check.mjs` cites none of the files this ticket changes.
  Change 4's `## Deployment` 6.1 and 6.4 are worded in this ticket's `active` commit.

## Change

1. Board check (A-072): `limen ticket check` and land refuse when `spec/build.md` at `main`'s `HEAD` differs from the
   board R-066's generator builds for that commit, with `spec/build.md differs from the board generated from
   spec/features/ at <sha12>` and `next: limen spec fix`; land refuses in its validate, so nothing is written (T-38).
2. Land refuses a job branch whose change against its merge base touches `spec/build.md`: `the job's branch changes
   spec/build.md, which only Limen's commands write` with `next: limen continue <id> "Restore spec/build.md as it was at
   your base"`, beside the owner-file refusal and not as an owner request (`src/job/landing.ts:772-791`); the test of
   `test/cli/land-refusals.test.ts:501-513` turns into this refusal.
3. The keeper's cut:
   - deleted by `git rm`: `src/commands/keeper.ts`, `templates/keeper.md`, `templates/modules/picture/keeper.md`,
     `templates/modules/group/keeper.md`, `test/cli/keeper.test.ts`, `test/s6-keeper.test.ts`,
     `test/runtime/context-message/keeper.md`, `test/runtime/context-message/keeper-continuation.md`;
   - `src/registry.ts:895-921`: the `keeper` entry goes; `limen keeper …` exits 2 with `next: limen spec fix` through
     the old-names table (`src/old-names.ts`, whose keeper route-flag entry at `:284` goes with it);
     `test/registry.test.ts:44-47` (`MOVED`) loses `keeper`;
   - the role and its route: `src/runtime/roles.ts:51`, `src/runtime/wrapper.ts:80` (`COMMIT_ASK`),
     `src/project/routes.ts:32` (`ROUTE_ROLES`), `src/project/setup.ts:47` (init's proposal),
     `src/runtime/context-message.ts:66` (`SPECS_ROLES` goes), `src/project/leftovers.ts:37`, `src/job/spawning.ts`,
     `src/job/job-slots.ts:3`, `src/spec/series.ts:115`; a record whose role is `keeper` (the archive) still reads, as
     records of other cut roles do;
   - the land check's last line (`src/spec/ticket-check.ts:167-173`) becomes `fix: limen continue <job> "Fix the
     tickets limen ticket check names"`; its header comments (`:1-2`, `:83`, `:124`) lose the keeper;
   - texts (the session's words, listed for Adrian at gate 5.6; T-09's budget test stays green or records the change):
     the manual's `## Spec keeper` section (`templates/manual.md:104-107`) goes; the worker's `## Ticket contract`
     (`templates/worker.md:7-10`) goes; `docs/jobs.md:81`, `:121-122`, `:146-155`, `docs/groups.md:101` (the lead lands
     through `limen group land` once R-077 builds it, and the group module is off until then), `docs/setup.md:93`,
     `:100`, `templates/modules/picture/manual.md:4`; `docs/commands.md` by its generator.
4. `limen migrate --dry-run` and `limen migrate` name a `keeper` key in the published `.agents/limen/routes.json`
   (`keeper route in .agents/limen/routes.json: no longer read; remove it through the owner channel`), which an owner
   file keeps until the owner removes it; `src/project/routes.ts:218-220` already names it to the coordinator as an
   ignored entry. `## Deployment` 6.1 drops the keeper from init's routes and 6.4 names the key's removal (the main
   session's edit of `plan.md`, in this ticket's commit).
5. Tests, the failing ones first (T-29): `ticket check` refuses a hand-changed and a stale board, passes a generated one;
   land refuses the same on `main` and a branch that changes `spec/build.md`; `limen keeper` exits 2 naming `limen spec
   fix`; `limen init` writes no keeper route; the routes file's `keeper` key in the migration report. In the existing
   `test/cli/ticket.test.ts`, `test/cli/land-refusals.test.ts`, `test/cli/old-names.test.ts`, `test/cli/init.test.ts`,
   `test/cli/migrate.test.ts`, `test/project/routes.test.ts`, `test/registry.test.ts`, and `test/plant.ts` where it
   names the keeper.
6. `adrian-rebuild/tools/test-context-size.mjs`: its table of roles (`ROWS`) loses the keeper's row with its
   reference file, which Change 3 deletes (Decision (5)).

## Out of scope

- Picture's map sources and its reader of the board (R-167, stage 8); `limen group land` (R-077).
- T-18's identifier scan that rejects "keeper" (R-085).

## Acceptance

- AC-1: `node --test test/cli/ticket.test.ts test/cli/land-refusals.test.ts test/cli/old-names.test.ts
  test/cli/init.test.ts test/cli/migrate.test.ts test/project/routes.test.ts test/registry.test.ts test/help.test.ts
  test/runtime/context-message.test.ts` → exit 0.
- AC-2: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-165.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-3: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-165.gate` → exit 0.
- AC-4: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-5: `git grep -n -i 'keeper' -- src/runtime/wrapper.ts src/project/setup.ts src/runtime/context-message.ts
  src/spec/ticket-check.ts src/job/job-slots.ts` → exit 1 (exit 0 at `616b2591`).
- AC-6 (judgment): the board check and the branch refusal run in land's validate and write nothing; no prompt, help or
  doc text tells a role to start or expect a keeper; an archived record of a keeper job still reads.

## Migration

`limen keeper` exits 2 naming `limen spec fix` (old-names table, tested); a project's `keeper` route is named by `limen
migrate` for the owner channel's removal (point 4). No `spec/` or `.limen/` format change.

## Risk

- A stale board on a project's `main` (a commit made before the migration, or a replay that removed a ticket move)
  holds every land until `limen spec fix`, which the refusal names (inventory risk R3).
- The group lead has no keeper until R-077; the group module is off in every project (`## Deployment` 4.9).

## Rollback

`git revert $(git log --format=%H --grep='^R-165:' adrian-rebuild --)`; the keeper and its files come back with the
revert.

## Decisions

- 2026-12-05 (1) D-224 (5), Adrian (about 18:05, "zgodnie z rekomendacjami", the variants sheet of R-066:
  `/tmp/claude-1000/s/128902914658/scratchpad/inv/R-066-sheet.md`): R-165 (M, `pair`, after R-066) is the board check
  of `ticket check` and land, land refusing a job branch that changes `spec/build.md`, and the keeper's cut.
- 2026-12-05 (2) D-224 (6), settled by the sources as the sheet listed them (D-183): `ticket check` and land refuse a
  board that differs from the generated one with `next: limen spec fix`; the branch refusal is no owner request; the
  keeper goes whole, `limen keeper …` exiting 2 with `next: limen spec fix`; init proposes no keeper route;
  `SPECS_ROLES` goes; `migrate --dry-run` names the routes file's `keeper` key, which Adrian removes through the owner
  channel; `docs/groups.md` stops promising the keeper; texts listed for Adrian at gate 5.6.
- 2026-12-05 (3) Settled by `limen-rebuild-82` under D-183 (engineering, Adrian's to overturn): the board check reads
  `main`'s `HEAD` (inventory open point 5), since land's closing commit writes the board itself; the land check's fix
  and the branch refusal name `limen continue <job>`, the job's own way to change its branch.
- 2026-12-05 (4) D-054 (3): the ticket stays `pair`; with these answers its `Run` is `night`.
- 2026-12-06 (5) The night run; night default, for Adrian to confirm (D-054 (2) (b), as R-153 Decision 7 and R-160
  Decision 9 fixed a tool their change broke in their own commit): the main session's gate after the implementer's
  `DONE` (`node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-165.gate` → exit 1) passed 3109 of
  3109 tests of the repository and failed 3 of 745 of `adrian-rebuild/tools`, all in
  `adrian-rebuild/tools/test-context-size.mjs`, whose `ROWS` (`:30`) still holds `["keeper", "keeper.md"]`: ":88 the
  report gives each role's context message, the size of its reference, and the cue" → `ENOENT … 
  test/runtime/context-message/keeper.md`; ":104 each role's cue is the turn cue, which is never empty" → `[ 'keeper',
  false ]` against `true`; ":117 the report has a row for each role template of the ref and no other" → no `keeper`
  row. The keeper's row goes from `ROWS` (Change 6), with the file's Polish summary if it names the roles.
