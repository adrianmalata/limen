<!-- PL: Ticket R-133 (po podziale przez sesję pod D-183, D-185): prompty czytane są z kopii opublikowanej zamiast z
checkoutu, do którego może pisać każdy job: wiadomość kontekstowa (wizja, styleguide, `AGENTS.md`, `CLAUDE.md`
koordynatora), powiadomienie o zmianie, skrót i ostrzeżenie tablicy, przypomnienia. Bez kopii polecenie albo start
koordynatora kończy się kodem 4 ze ścieżką i krokiem wdrożenia; `.limen/` zostaje w checkoucie. Ustawienia
(`limits.json`, moduły, limit testów) przechodzą w R-137. Napisany 1.12 w dzień (`limen-rebuild-62`) z inwentarza
`evidence/inventories/R-133.md`; fakty sprawdzone ponownie na `ac9c875` 2.12 (`limen-rebuild-67`, decyzje 5–9);
decyzje 10–12 to poprawki po implementacji i dwóch rundach recenzji. Stan: `done`. -->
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

Facts at `ac9c875` (`evidence/inventories/R-133.md` sections 1, 3, 5, 7, written at `6b8f598`; checked again by the
main session at protocol step 2, Decision 5):
- `projectText(root, path)` = `readOptional(join(root, path))` (`src/runtime/context-message.ts:275-277`) feeds
  `bodyParts` (`:146-166`: the vision, the styleguide, for an isolated session the project's `AGENTS.md`, and for an
  isolated coordinator its `CLAUDE.md`, `:161`) and so `contextMessage` (`:102-105`) and `changedSince` (`:123-127`);
  `guidance` reads the styleguide or the vision through `projectText` (`hook/communication.ts:661-668`).
- `hook/communication.ts`: `changeNotice` (`:382`) compares the frozen message with `changedSince` of
  `sessionRoot(context.cwd)`; `boardDigest` (`:437`) and `digestText` (`:451-461`) read `spec/build.md` with
  `readOptional`; `startingContext` (`:467-473`) builds the coordinator's message; `turnCue` (`:480`) adds
  `boardAdvisory` (`:498-508`), which reads `spec/build.md` too. Every hook reader gets its root from
  `sessionRoot(cwd)` = `LIMEN_CONTEXT_ROOT || cwd` (`src/runtime/hook-set.ts:44-46`), which spawn and continue set to
  the canonical root (`src/job/spawning.ts:682`, `src/job/continuation.ts:602`).
- The same root also locates `.limen/` (the job folder, group state, R-050's registration), so the root itself cannot
  become the copy (inventory section 3).
- A missing project file leaves its part out silently today (`readOptional`, `src/project/inherit.ts:37-43`).
- `src/project/published-copy.ts` (R-055): `copyFolder()` is `COPY_FOLDER` (`/var/lib/limen/published`) or the test
  knob `LIMEN_COPY_ROOT` (`:32`, `:47-49`); `copyLayout(root)` takes the real path of the root and names the link
  `<folder>/<id>` by `coordinatorId` (`:63-66`); `readCopy(layout)` (`:80-96`, asynchronous) reads the link and refuses
  one that names anything but `.<id>-<commit>` as damaged data.
- `seat/coordinator.ts` `start` (`:99-137`) checks the root, the account, Git and the engine, then registers the
  coordinator (`registerCoordinator`) and only then starts Pi.
- No test covers the board advisory; `plant()` (`test/plant.ts:557`) writes the owner files into the checkout and 48
  test files call it.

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
   follows the published board), `templates/modules/github/manual.md` (Decision 8) and the golden context messages.
   Step 5.23 of `## Deployment` already has A-037's wording ("the next turn's notice or digest and the next session's
   context message"), so the plan does not change.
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

Settled at protocol step 2 (2026-12-02, by day, `limen-rebuild-67`, at `ac9c875`), each by the session under D-183
and D-186:
5. The cited files moved places since `6b8f598` (R-055, R-050, R-131, R-132, R-051, R-052, R-053 and R-058 changed
   them) without changing what the facts say; the Problem's facts are `ac9c875`'s, with R-055's module and the
   coordinator start added.
6. `promptRoot` is synchronous, since every reader it serves is (`readOptional`, `contextMessage`, `changedSince`, the
   hook's readers): it takes `copyLayout` of the root's real path and reads the link with `readlinkSync`, and the link's
   check (`.<id>-<commit>`, else damaged data) is one function that `readCopy` and `promptRoot` share. A missing link
   is `NO_PUBLISHED_COPY`; any other failed read is the file system's.
7. The coordinator start checks the copy with `promptRoot` after Git's check and before `registerCoordinator`, so a
   refused start writes no registration; its `SeatFailure` names the copy's folder and step 5.1's `install`.
8. R-131's note on R-133 (`## Tickets`; R-131 `outcome.md` → Open point 1) joins Change 5: the sentence "Use the
   registered project root explicitly even when this tab is in another repository" leaves
   `templates/modules/github/manual.md`, since each project's own registered coordinator acts for it; the `github`
   commands keep their `<root>` argument (R-058 Decision 10 (b)), which the pointer fills in.
9. No change names a new TypeScript file (every test file of Change 6 exists at `ac9c875`); a new module or test file
   the implementer finds it needs gets a basename no tracked file has (D-189). No record or claim gains a field.

After the implementer's first `DONE` (2026-12-02, by day, `limen-rebuild-67`), each by the session under D-183 and
D-186:
10. (a) A link whose tree is gone is a missing copy too: `promptRoot` checks that the link resolves to a folder, and a
    dangling link gives `NO_PUBLISHED_COPY` naming the link, so no part is ever left out silently (AC-6; the
    implementer's open point 2); tested in `test/project/published-copy.test.ts`. (b) `docs/commands.md`'s row of
    exit code 4 names `NO_PUBLISHED_COPY` (open point 1). (c) The implementer's deviations are accepted:
    `templates/manual.md` says "only through the owner channel", since `land-owner` is R-135's and not yet true
    (D-122 (1)); `promptRoot` returns the link's path, which each read resolves; the exports `COPY_INSTALL` and
    `missingCopy`; the short status line (T-10); the five fixtures outside Change 6 that now publish; `republish`
    copies the checkout's files under a random id. Open points 3–6 stay in `outcome.md` (status inside a job's
    worktree, workspaces, `limen init`'s line and the module switches are R-137's).

Review round 1 (2026-12-02, `limen-rebuild-67`): `PASS` with four notes (`review.md`); the fixes, by the session under
D-183 and D-186:
11. F1: `limen status`'s copy line for a link whose tree is gone says what the refusal says (it names a tree that is
    no folder), not that the link is missing; tested. F2: an `<id>` in the copies folder that is no link (a plain file
    or folder, `readlink`'s `EINVAL`) is damaged data, refused as `readCopy` refuses a link to anything but
    `.<id>-<commit>` (`BAD_DATA`, naming the path); `promptRoot` refuses with it, and `limen status` prints it on its
    one copy line instead of failing as a whole; tested. F3: the status test's comment names no workspace the test
    lacks, and `test/cli/spawn.test.ts`'s header comment is wrapped evenly. Note 1 (parts of two commits when a
    publication lands during one message's build) no change: reading through the link never reads a removed tree,
    and the next run's notice names the files that differ (A-037); `outcome.md` → Open points.

Review round 2 (2026-12-02, `limen-rebuild-67`): `PASS` with three notes (`review.md`); the last round of fixes, by the
session under D-183 and D-186:
12. F4: `limen status`'s `BAD_DATA` copy line fits T-10's 100 characters on the seat (a 12-digit id), for example
    `BAD_DATA: <link> is no link to a published tree`; the refusal itself keeps its full text; tested by length. F5:
    the remedy the refusal names repairs a link whose tree is gone: the owner channel's `keepCopy`
    (`seat/owner-channel.ts`) writes the copy again when the link names `main`'s tip but its tree is no folder, so the
    next publication run or step 5.1's install makes it whole; tested in `test/seat/owner-channel.test.ts`; this is
    R-055's module, changed only there. F6: `test/plant.ts`'s header comment is wrapped evenly.
