<!-- PL: Ticket R-133 (po podziale przez sesję pod D-183, D-185): prompty czytane są z kopii opublikowanej zamiast z
checkoutu, do którego może pisać każdy job: wiadomość kontekstowa (wizja, styleguide, `AGENTS.md`, `CLAUDE.md`
koordynatora), powiadomienie o zmianie, skrót i ostrzeżenie tablicy, przypomnienia. Bez kopii polecenie albo start
koordynatora kończy się kodem 4 ze ścieżką i krokiem wdrożenia; `.limen/` zostaje w checkoucie. Ustawienia
(`limits.json`, moduły, limit testów) przechodzą w R-137. Napisany 1.12 w dzień (`limen-rebuild-62`) z inwentarza
`evidence/inventories/R-133.md`. Stan: `ready (D-185)`, po R-055 i R-050. -->
# R-133 Prompts come from the published copy

## Problem

Every prompt part Limen builds from a project file reads the agents' checkout, which any job can write: the vision,
the styleguide, `AGENTS.md`, the board's digest and advisory, the reminders, and after R-050 the coordinator's
`CLAUDE.md`, so one job can rewrite what every later role reads (A-011 (a), A-096, z. 16).

Sources (each quoted as decided):
- A-011 (a): "Files that feed prompts (vision, styleguide, `.agents/limen/**`, board sections, test-line cap) are read
  from the published copy, maintained by the owner channel after each publication in a directory the agents can only
  read."
- A-096: "the project's `CLAUDE.md` reaches the coordinator in its context message (R-050), read from the published
  copy once the readers switch (R-133); jobs keep `["project"]`, their worktree being their own branch."
- D-181 (3): "with no copy, a command or hook that needs it ends exit 4 naming the folder and the deployment step;
  deployment makes each project's copy before its coordinator starts again; tests use the knob. A workspace without
  Git, which has no `main` to publish, gets the same refusal"; rejected: "fallbacks to the checkout".
- The note on R-133 in `## Tickets`: "`LIMEN_CONTEXT_ROOT` still locates `.limen/jobs`, so the copy has its own path";
  "the coordinator's own board, vision or styleguide edits reach its digest only after publication"; "the
  coordinator's `CLAUDE.md` part of the context message reads the copy (A-096)".
- A-037 (gate 2): the message is frozen per session; a change reaches the next run as a notice.

Facts at `6b8f598` (`evidence/inventories/R-133.md` sections 1, 3, 5, 7; checked by the main session):
- `projectText(root, path)` = `readOptional(join(root, path))` (`src/runtime/context-message.ts:264-266`) feeds
  `bodyParts` (`:136-155`: vision, styleguide, an isolated job's `AGENTS.md`) and so `contextMessage` (`:92-95`) and
  `changedSince` (`:113-117`); `digestText` and `boardAdvisory` read `spec/build.md` (`hook/communication.ts:354-378`,
  `:414-425`); `guidance` reads the styleguide or the vision (`:576-585`); every hook reader gets its root from
  `sessionRoot(cwd)` = `LIMEN_CONTEXT_ROOT || cwd` (`src/runtime/hook-set.ts:33-35`), and spawn and continue pass the
  canonical root (`src/job/spawning.ts:293-303`, `src/job/continuation.ts:268-269`).
- The same root also locates `.limen/` (the job folder, group state, R-050's registration), so the root itself cannot
  become the copy (inventory section 3).
- A missing project file leaves its part out silently today (`readOptional`, `src/project/inherit.ts:32-38`).
- No test covers the board advisory; `plant()` (`test/plant.ts:433-507`) writes the owner files into the checkout and
  47 test files call it.

## Change

1. `src/project/published-copy.ts` (R-055's module): `promptRoot(projectRoot)` returns the copy's path for the real path
   of the project root (R-050's `<id>`), or throws `NO_PUBLISHED_COPY`, class environment (exit 4), naming
   `/var/lib/limen/published/<id>` and step 5.1, which makes it; a workspace without Git gets the same code with a line
   that a workspace has no published `main`. No reader falls back to the checkout.
2. The prompt readers take their files from `promptRoot` of the project root they already get, while `.limen/` stays on
   that root: `bodyParts` (vision, styleguide, an isolated job's `AGENTS.md`, R-050's `CLAUDE.md` part), so
   `contextMessage` and `changedSince` read one source; `digestText` and `boardAdvisory` (`spec/build.md`); `guidance`.
   The reminders still match the edited path against the worktree.
3. Where the exit 4 shows: spawn and continue refuse in their validate, before anything is written; R-050's coordinator
   start (`seat/coordinator.ts start`) refuses before Pi starts; `limen status` prints one line naming a missing copy; a
   hook that meets no copy throws, which Pi reports as an extension error.
4. `test/plant.ts`: `plant()` also writes a published copy under `LIMEN_COPY_ROOT` (R-055 Decision 13) in R-055's layout, and a
   helper `republish(root)` writes it again after an owner-file or board edit; tests that edit those files mid-run call
   it.
5. Texts: `docs/setup.md` (the message's and the notice's parts come from the published copy; an edit reaches them once
   published), `templates/manual.md` (the vision and styleguide change through Adrian's `land-owner`; the board digest
   follows the published board), the golden context messages, and step 5.23's wording ("the next turn's notice or
   digest, and the next session's message", as A-037 has it).
6. Tests: `test/project/published-copy.test.ts` (`promptRoot`: a symlinked project root finds its copy; no copy and a
   workspace give `NO_PUBLISHED_COPY`), `test/runtime/context-message.test.ts` (each part read from the copy while the
   checkout holds other text; the coordinator's `CLAUDE.md` part), `test/hook/communication.test.ts` (notice, digest,
   advisory and reminders from the copy; the advisory, which no test covers today; an unpublished board edit does not
   reach the digest), `test/cli/spawn.test.ts` and `test/cli/continue.test.ts` (exit 4 with no copy, nothing written),
   `test/cli/status.test.ts`, `test/seat/coordinator.test.ts` (start refused with no copy).

## Out of scope

- Settings: `limits.json`, the module switches, the wrapper's limits, the test-line cap, the poller, the migration
  report and the workspace commands (R-137).
- Files Claude Code loads itself in a job's worktree (`["project"]`, D-181 (4)); the project stub (R-130).

## Acceptance

- AC-1: `node --test test/project/published-copy.test.ts test/runtime/context-message.test.ts test/hook/communication.test.ts` → exit 0.
- AC-2: `node --test test/cli/spawn.test.ts test/cli/continue.test.ts test/cli/status.test.ts test/seat/coordinator.test.ts` → exit 0.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-133.fails` → exit 0, its run in
  `outcome.md` → `## Fails before`.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-133.gate` → exit 0.
- AC-5: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-6 (judgment): no prompt part comes from a file a job can write; a missing copy stops the command or the start with
  the folder and the step named, never with a part silently left out.

## Migration

Nothing on disk changes form; the source of the prompt parts moves. Deployment order: after 5.0 no coordinator starts
again and no job is spawned until 5.1's `install` has made the copies (step 5.0 says so); then 5.23. Owner-file edits
made directly in a checkout (step 4.9) must be committed before 5.1's last hand push, so the copy starts with them
(step 5.1 says so; R-137's report lists any left).

## Risk

- The coordinator's own uncommitted or unpublished edits of the board, vision or styleguide no longer reach its digest,
  notice or reminders; the board advisory stays until the trim is published (the timer runs every minute).

## Rollback

`git revert $(git log --format=%H --grep='^R-133:' adrian-rebuild --)`; nothing on disk changes.

## Decisions

Settled when the ticket was written (2026-12-01, by day, `limen-rebuild-62`), each by the session under D-183 (D-185):
1. R-133 is split: prompts here, settings in a new R-137, after R-133; the inventory's three areas are more than one L.
2. The readers map the project root to the copy inside; the root stays the checkout, since it also locates `.limen/`.
3. The exit 4 names step 5.1, whose `install` makes the copy; D-181 (3) asks for "the deployment step".
4. The message and the notice switch in the same commit, so `changedSince` compares like with like.
