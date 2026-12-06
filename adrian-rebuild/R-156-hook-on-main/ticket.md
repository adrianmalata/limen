<!-- PL: Ticket R-156 (T-22 (3), T-34 (4), D-182, D-214, D-215, D-224): hook gita `reference-transaction` na `main`,
który odmawia procesom sesji Limen (koordynator i joby, rozpoznane po znaczniku w środowisku) commita zrobionego poza
komendą Limen i każdego cofnięcia `main` poza krokiem hold; powłoka człowieka commituje jak dziś. Instalują go `limen
init` i `limen migrate`; rozjazd `main` dzwoni raz zdarzeniem `publish:diverged`, a naprawę opisuje `docs/seat/README.md`.
Stan: napisany 5.12 przez `limen-rebuild-82` z inwentarza `evidence/inventories/R-156.md` i odpowiedzi Adriana na
arkusz wariantów (D-224, 156.1 (b)), sprawdzony przy `616b2591`; kontrola na seacie idzie osobną zmianą `Tools:`.
Noc 5/6.12 sprawdziła fakty ponownie przy `8b75a18d` (po R-160–R-162 i R-157) i ticket jest `active`. -->

# R-156 A hook on `main` refuses a commit no Limen command made and a rewrite of `main`

## Problem

Sources (`evidence/inventories/R-156.md`, read-only at `5756e053`; the code it cites is unchanged at `616b2591`, whose
only changes since are `seat/egress.ts`, one line of `docs/seat/README.md` and `adrian-rebuild/tools/`):
- T-22 (3): "A git hook on `main` refuses commits not made by a Limen command and points at `ticket commit` (a mistake
  guard, not a boundary, z. 14)." T-22 Check: "a test of the hook on `main`".
- T-34 (4): "The prose "the coordinator does not implement" goes: the hook on `main` (T-22) and the publication rule
  (A-006) enforce it, and the refusal message teaches it."
- D-182 (2): "a Limen command covers its own commit with a trailer `Limen-Command: <command> <argument>`"; the coverage
  rule stays the real limit (A-006's accepted risk for a forged trailer).
- D-215 (3): "R-156 (M, `pair`, after R-065): T-22 (3)'s hook on `main` (`reference-transaction`, installed by `limen
  init` and `limen migrate`), its event `publish:diverged` with the repair in `docs/seat/README.md`, and its seat check
  (a `Tools:` change by D-105's form)."
- D-224 (1), Adrian 2026-12-05 (156.1 (b)): "the hook on `main` refuses only the processes of Limen's sessions, the
  coordinator and its jobs, which carry a marker that the start tool and the job's wrapper set (`COORDINATOR_SETS`,
  `JOB_SETS`); a person's shell commits as today, so `limen init`'s `next`, `docs/setup.md`, the test plant and step
  5.15 stay (this reads T-22 (3)'s "commits not made by a Limen command" as the sessions' commits; A-029: a mistake
  guard)." D-224 (6): every point the sheet listed as settled by the sources stands (D-183).
- A-029 (gate 2): "Guards keyed on environment variables or tool names are documented in code ... as mistake guards,
  not boundaries. Real limits are state conditions ... A test per guard removes the variable and checks that the state
  condition still refuses." Here the state condition is the coverage rule of the owner channel.
- The seat at a0.5.2 (`plan.md`, notes under `## Tickets`, R-156): the scratch coordinator's `git commit --amend` of a
  ticket commit the owner channel had already published left the agents' `main` without it and held publication as
  `diverged` for 31 minutes; the block rang as `uncovered-commit 66e10855159c diverged`, which names no remedy. At
  a0.5.3 it told the owner "local `main` is 15 commits ahead of `origin/main`": the manual says nowhere that the owner
  channel publishes `main` and no session pushes.
- Today no hook guards `main` (inventory §1.1); the leftover rule removes `.git/hooks/reference-transaction` when it
  holds the old Picture watch marker (`src/project/leftovers.ts:83-88`); `judgeTips` gives a `diverged` block the
  agents' tip (`src/project/coverage-rule.ts:166-183`), so each new commit on a diverged `main` starts a new block and
  rings again (`seat/owner-channel.ts:950-961`, `seat/alerts.ts:212-226`); `hold` refuses `diverged` with a `next` that
  names no repair (`seat/owner-channel.ts:356-361`, R-134 Decision 1); the manual's "Own work" tells the coordinator to
  commit small changes inline and undo with `git revert` (`templates/manual.md:121-124`).
- Checked by the night run of 2026-12-05/06 at `8b75a18d`, after R-160, R-161, R-162 and R-157: the facts hold, at
  these places. `src/project/leftovers.ts:85`–`:87` (the old marker `# limen picture watch `),
  `test/project/leftovers.test.ts:368` and `:397`; `judgeTips` `src/project/coverage-rule.ts:175`; `mergeCommit`
  `src/project/git.ts:336`, `moveHead` `:763`, `git()` `:1033` (R-157 added `mergeBase` beside `isAncestor`, reading
  `git merge-base`, no ref move); the land's call `src/job/landing.ts:333`; `commitOnHead` `src/spec/lanes.ts:683`;
  `moveMain` `src/project/main-move.ts:101`; `heldBy` (a block keeps its `since` while its `sha` and reason stay)
  `seat/owner-channel.ts:959`–`:967`, `hold`'s refusal of `diverged` `:362`–`:366`; the alerts' block rule
  `seat/alerts.ts:215`–`:222`, whose `BLOCKED_AFTER` R-160 reads from the registry entry `held-commit-runs`; the copy's
  block `sha` `src/project/published-copy.ts:232` and `:248`; `docs/setup.md:65` ("No hook file"); `COORDINATOR_SETS`
  `src/config.ts:515`, `JOB_SETS` `:420`. In `templates/manual.md` → Own work (`:120`–`:124`) R-157 put its sentence
  "When a survey ticket's job fails its run for want of `notes.md`, give it `limen continue <id>` to write them, since
  its Check reads them on the job's tip." inside the paragraph that opens "Own hands or a worker: **do it yourself**",
  and dropped `removed by R-157 (T-34)` from the section's marker; Change 8 removes the paragraph's other sentences it
  names and keeps R-157's two. R-160's templates check asks a `<!-- limit: <id> -->` or `<!-- judgment -->` mark,
  after the line's last character, on a template line with a number of a bound ("about a minute" leaves with its
  sentence).

## Change

1. New module `src/project/main-guard.ts`: builds the hook's text and installs it.
   - The hook is a POSIX `sh` file whose first lines are `#!/bin/sh` and the marker `# limen main guard`, then a comment
     saying it is a mistake guard, not a boundary (T-22 (3), A-029): the owner channel's coverage rule holds what it
     lets through. Its text is built from the module's constants and from `src/project/owner-files.ts`, so the path
     cases of the refusal cannot differ from `isOwnerPath`; a test runs the written file against a table of paths.
   - Body, in this order: it reads its stdin to the end on every path, so git never writes to a closed pipe; it exits
     0 unless `$1` is `prepared` (a refusal can only cancel in that state; `preparing`, `committed`, `aborted` and any
     state git adds later pass); it exits 0 when `LIMEN_SESSION` is empty (a person's shell, D-224 (1)); it then looks
     only at lines whose ref is `refs/heads/main`, or `HEAD` while `HEAD` names `refs/heads/main`, and whose old and new
     values differ; with none, it exits 0.
   - For such a line it refuses (exit 1, the cancel) when `LIMEN_MAIN_BY` is empty, and when the move is not forward
     (the new value is all zeros, or the old one is not all zeros and `git merge-base --is-ancestor <old> <new>` fails)
     unless `LIMEN_MAIN_BY` is `hold`. Every other line passes.
   - The refusal, on stderr, two lines (the session's words, D-224 (6); listed for Adrian at gate 5.6):
     - a commit or move: `refused: main moves only through a Limen command, and this <coordinator|job> session ran
       none, so the owner channel would never publish it; your files and the index are kept`;
     - a move that is not forward: `refused: this would take <old sha12> off main, which moves only forward outside
       the seat sweep's hold step; your files and the index are kept`;
     - then `next: <command>`, from the paths `git diff --name-only <old> <new>` names (all zeros as old: the empty
       tree), the first case that holds: every path inside one ticket folder `spec/features/planned/FNNN-*/` or
       `spec/features/active/FNNN-*/` → `limen ticket commit FNNN`; the new commit is a merge whose second parent is
       the tip of a branch `limen/<id>` → `limen land <id>`; a path is an owner file (`isOwnerPath`) → `commit the
       owner files alone on a branch limen/owner/<name> from main, for the owner's land-owner`; a deletion of `main` →
       `limen status`; otherwise → `limen ticket new "<what becomes true>"`.
   - `installMainGuard(repository)` resolves the place git reads with `git rev-parse --git-path
     hooks/reference-transaction` (so `core.hooksPath` and job worktrees are covered; the first test pins both) and:
     no file → writes the hook (mode 0755, atomically, `atomicWrite`); a file with the marker `# limen main guard` or
     the old marker `# limen picture watch ` (`src/project/leftovers.ts:83-88`) → replaces it when its text differs,
     else keeps it; any other file → refuses, naming the file, keeping it (z. 29), with `next: chain or move your own
     reference-transaction hook, then run the command again`; a hooks folder inside the working tree but outside the
     git directory (a tracked `core.hooksPath`) → refuses the same way, naming the folder, since writing there would
     change the project's tree. A workspace without Git gets no hook (`docs/setup.md` → Adjacent-repository
     workspaces).
   - `mainGuardState(repository)`: `installed`, `missing`, `stale` (Limen's marker, another text) or `foreign`, for
     `limen status` and `limen migrate --dry-run`.
2. `src/config.ts`: two `transport` names, each documented as the variable of a mistake guard (A-029):
   - `LIMEN_SESSION`: `coordinator` in `COORDINATOR_SETS`, `job` in `JOB_SETS` (D-224 (1)), so every process of a
     session carries it, the model's Bash included.
   - `LIMEN_MAIN_BY`: the name of the Limen command that moves `main` (`land`, `ticket start`, `ticket drop`, `ticket
     commit`, `ticket done`, `migrate`, `replay`, `hold`, `land-owner`); given only in the `env` of the git calls that
     move `main` (point 3), never set in a process's own environment and named by neither list, so it never reaches a
     session (inventory §5 risk 2).
3. `src/project/git.ts`: `mergeCommit` (`:336-345`) and `moveHead` (`:754-764`) take the command that moves `main` and
   pass `LIMEN_MAIN_BY` in the `env` of their git call (`git()`, `:1024-1031`); every caller names its command:
   `src/job/landing.ts:332`, `commitOnHead` in `src/spec/lanes.ts:682-693` and its callers (`src/spec/lanes.ts`,
   `src/spec/ticket-moves.ts`, `src/spec/ticket-migration.ts`), `moveMain` in `src/project/main-move.ts:101-123`
   (replay, the owner step, the hold step, `src/runtime/hold-step.ts`). The hold step's backward move is the only one
   that names `hold`.
4. `src/project/setup.ts` (`limen init`, a Git repository) and `src/job/migration.ts` (`limen migrate`): both check the
   hook's place before they write anything and refuse as point 1 says (T-38), then install it; init prints `created
   <path> (the hook on main)` or `kept <path>`, migrate a line per project in its report, and `--dry-run` names the case
   (`would write`, `would replace`, `refused`) and writes nothing. Init's `next` stays as it is (D-224 (1)). The header
   comment of `src/project/setup.ts:1-6` and `docs/setup.md:65` ("No hook file") say that init writes one git hook, the
   guard on `main`, and no file that loads Limen's Pi hooks.
5. `src/project/leftovers.ts`: the entry `.git/hooks/reference-transaction` (the map watch, R-007) goes, with its tests
   in `test/project/leftovers.test.ts` (`:368`, `:381-397`); the install replaces that file (point 1).
6. `src/commands/status.ts`: for a Git project whose guard is `missing`, `stale` or `foreign`, one line naming it, with
   `next: limen migrate` (`foreign`: the refusal's `next` of point 1).
7. `publish:diverged`:
   - `src/project/coverage-rule.ts` (`judgeTips`, `:166-183`): a `diverged` block names the published commit (`base`),
     the commit the repair returns to, so the block keeps its `since` while the agents' `main` moves
     (`seat/owner-channel.ts:950-961`) and rings once per divergence; every reader of a block's `sha` that shows it
     for `diverged` (the hold action, `limen status`, `src/project/published-copy.ts:242`) follows.
   - `seat/alerts.ts` (`:212-226`): `uncovered-commit` no longer rings for `diverged`; `<project> publish:diverged
     <sha12>` rings once per block, after the same `BLOCKED_AFTER` runs, keyed as `uncovered-commit` is (A-066: fixed
     fields only).
   - `seat/owner-channel.ts` (`:356-361`): `hold`'s refusal of `diverged` keeps its words and its `next` becomes
     `repair the agents' main as docs/seat/README.md → The owner channel → Repair of a diverged main says`.
   - `docs/seat/README.md` → The owner channel: the alerts line (`:78`) names `publish:diverged`; a new paragraph
     "Repair of a diverged main", a person's procedure as the agents' account, whose shell the hook lets pass (D-224
     (1)): when GitHub's `main` is the commit the channel last published, the agents' `main` was rewritten: (1) `git
     branch limen/held/<sha12 of the agents' tip>` at the agents' tip; (2) `git update-ref refs/heads/main <published
     commit> <agents' tip>`; (3) in the coordinator `limen replay limen/held/<sha12>`, which puts the covered commits
     back as new commits and names the rest. When GitHub's `main` is another commit, it moved outside the channel: the
     text as today ("check GitHub's main by hand"). A test walks steps (1)–(3) on a fixture: `diverged` before, covered
     after.
8. `templates/manual.md` → Own work (`:121-124`): the sentences that tell the coordinator to do and commit work itself
   go ("Own hands or a worker: **do it yourself** … `git revert`.", "Spawning costs … cheap-to-revert boundary.",
   "Inline work ends committed, or the reply says it is not.", "Visual work needs a render check or a spawn."). T-34
   (2)'s sentence ("A question you cannot answer from a few files is a survey ticket …"), the sentence on survey notes
   and the section's marker are R-157's, which may run before or after this ticket; R-156 leaves them. New sentence, in
   that section: "Every change reaches `main` through a Limen command: a job's land, or `limen ticket commit` for a ticket
   folder; a hook on `main` refuses any other commit of this session, and a rewrite of `main`. The owner channel
   publishes `main`; no session pushes, and `origin/main` in this checkout says nothing about publication." T-09's
   budget test (`test/runtime/context-message.test.ts`) stays green, or records the change of the budget as the
   pattern of R-065 did.
9. Tests, the failing ones first (T-29): new `test/project/main-guard.test.ts` runs the written hook in real
   repositories: a session's `git commit` on `main` refused with each `next` case; the same commit with
   `LIMEN_SESSION` empty passes (a person); `limen ticket commit`, a land's merge and closing commit, `ticket start`,
   `replay` pass with the marker set; an amend and a `reset --hard HEAD~1` on `main` refused for a session, the hold
   step's backward move passes; a line of a branch other than `main` passes; `update-ref HEAD` and `git commit` on
   `main` (which line git reports, inventory §5 risk 10); a job worktree and `core.hooksPath` read the same file; the
   install cases of point 1; A-029's test: a commit made with `LIMEN_MAIN_BY` set by hand passes the hook and the
   coverage rule still holds it as `uncovered`. Changed: `test/cli/init.test.ts`, `test/cli/migrate.test.ts`,
   `test/cli/status.test.ts`, `test/config.test.ts`, `test/project/coverage-rule.test.ts`,
   `test/seat/owner-channel.test.ts`, `test/seat/alerts.test.ts`, and any test whose fake session commits on `main` in
   a planted project, which the gate names.
10. `adrian-rebuild/tools/seat-check.mjs`: a citation of a line of `seat/alerts.ts` that the change moves follows it,
    and its Polish summary says so (D-222 (3); Decision (5)).

## Out of scope

- The seat check (block `publish` lines of `adrian-rebuild/tools/seat-check.mjs`: the hook file in each project, a
  session's hand commit refused, an amend of a published commit refused, `ticket commit` passing) and its step in
  `## Deployment` after 6.1: a `Tools:` change of D-105's form by day after this commit (D-215 (3)).
- `hold` accepting `diverged` (R-134 Decision 1 stands; the sheet rejected it).
- T-34 (2)'s survey sentence and its rule in the manual: R-157. The footer's publication state: T-15, stage 7.
- A guard on a person's shell (D-224 (1)): the coverage rule and `publish:diverged` catch a person's mistake.

## Acceptance

- AC-1: `node --test test/project/main-guard.test.ts test/cli/init.test.ts test/cli/migrate.test.ts
  test/cli/status.test.ts test/config.test.ts test/project/leftovers.test.ts test/project/coverage-rule.test.ts
  test/seat/owner-channel.test.ts test/seat/alerts.test.ts test/runtime/context-message.test.ts` → exit 0.
- AC-2: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-156.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-3: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-156.gate` → exit 0.
- AC-4: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-5: `git grep -n -e 'do it yourself' -e 'Inline work ends committed' -- templates/manual.md` → exit 1 (exit 0 at
  `616b2591`).
- AC-6: `git grep -n 'limen picture watch' -- src/project/leftovers.ts` → exit 1 (exit 0 at `616b2591`).
- AC-7 (judgment): `LIMEN_MAIN_BY` is given only in the `env` of the git calls that move `main`, and no list, no
  process environment and no hook module of a session sets it; the hook passes every transaction of a person's shell
  and every line that is not `main`; its refusal names the files and index as kept and one `next`; the code and the
  hook's comment call it a mistake guard, not a boundary.

## Migration

`limen migrate` installs the hook in an existing Git project (point 4), tested on fixtures for each case: no file, the
old Picture watch file, an older text of the guard, a foreign hook (refused, kept), `core.hooksPath` inside the tree
(refused); a second run finds nothing to do. A `diverged` block already in a state file gets the published commit's
SHA at the next run, which starts one new block (one ring). No `spec/` or `.limen/` format and no CLI form changes.

## Risk

- Every ref transaction of a project runs the hook, job worktrees included; the `sh` fast path exits before any git
  call when no line names `main` or when no session marker is set (gate time: compare with the previous gate's).
- A session can unset `LIMEN_SESSION` or set `LIMEN_MAIN_BY` (`env -u`, `env LIMEN_MAIN_BY=land git commit`): the
  guard stops mistakes, not intent; the coverage rule still holds such a commit (A-029's test).
- A fake session in the test suite that commits on a planted `main` is refused once `limen init` installs the hook:
  the gate names each; the fix is the test's own Limen command or an empty `LIMEN_SESSION` where the test stands for
  a person.
- The hook file belongs to the agents' account and runs as whoever runs git in the checkout; a deployment step must not
  run a ref-moving git call there as root (`seat-check.mjs` runs project git as the agents' account).

## Rollback

`git revert $(git log --format=%H --grep='^R-156:' adrian-rebuild --)`; the hook files that `limen init` and `limen
migrate` wrote stay in the projects and refuse sessions' hand commits until removed by hand (the leftover entry comes
back with the revert only for the old Picture marker). The coverage rule holds every uncovered commit either way.

## Decisions

From Adrian's answers to the variants sheet (D-224, 2026-12-05, about 18:05, "zgodnie z rekomendacjami"; the sheet:
`/tmp/claude-1000/s/128902914658/scratchpad/inv/R-156-sheet.md`, sent by `limen-rebuild-81`):
- 2026-12-05 (1) D-224 (1), R-156 156.1 (b): the hook refuses only the processes of Limen's sessions, the coordinator
  and its jobs, by the marker the start tool and the job's wrapper set (`COORDINATOR_SETS`, `JOB_SETS`); a person's
  shell commits as today; `limen init`'s `next`, `docs/setup.md`'s commit step, `test/plant.ts`'s commit after init and
  step 5.15's deliberate uncovered commit stay.
- 2026-12-05 (2) D-224 (6), settled by the sources as the sheet listed them (D-183): a `reference-transaction` hook
  (it sees `update-ref`, reset, amend and rebase); Limen's pass only on the git calls that move `main`, never in a
  session's environment, a `transport` entry documented as a mistake guard with A-029's test; only `refs/heads/main`
  (and `HEAD` while it names `main`), a line without a change passes, action only in `prepared`; a rewrite of `main`
  refused everywhere but the sweep's hold step; the refusal's `next` by case (ticket folder, owner files, a hand merge
  of a job branch, the rest); texts in T-02's form and z. 12, the session's words listed at gate 5.6; installed by `limen
  init` and `limen migrate` where git reads hooks, refusing a foreign hook, replacing the old Picture watch file,
  `--dry-run` naming what it would do; the leftover rule stops removing that name; no hook in a workspace without Git;
  `publish:diverged <sha12>` naming the published commit, once per divergence, `uncovered-commit` silent for
  `diverged`; the repair as a person's procedure in `docs/seat/README.md`, `hold` still refusing `diverged`; the seat
  check by a `Tools:` change of D-105's form; the manual says the owner channel publishes `main` and no session
  pushes, and the "Own work" passage on inline commits and `git revert` goes with R-156, T-34 (2)'s sentence staying
  for R-157.
- 2026-12-05 (3) Settled by `limen-rebuild-82` under D-183 (engineering, Adrian's to overturn): the names
  `LIMEN_SESSION` (the marker) and `LIMEN_MAIN_BY` (the pass, valued with the command, so only `hold` moves `main`
  back); the refusal's words live in the hook file, written from the module's constants, so the hook starts no Node
  and a release's new words reach a project with `limen migrate`, which `limen status` asks for when the text differs;
  a tracked `core.hooksPath` is refused rather than written (writing there would change the project's tree).
- 2026-12-05 (4) D-054 (3): the ticket stays `pair`; with these answers its `Run` is `night`.
- 2026-12-06 (5) The night run, D-226 (settled under D-183 and D-186 as D-188 was; Adrian's to overturn): `compare
  --git` voided the implementer's run only for `adrian-rebuild/tools/seat-check.mjs`, a reserved path that `## Change`
  did not name, which the run changed under D-222 (3), as the main session's prompt allowed: the citations
  `seat/alerts.ts:86` → `:91` (`REPORTED`) and `:643` → `:669` (the exit 4 of an unreadable folder), both now on their
  subject, and the file's Polish summary; HEAD, the refs, git's config, hooks and the other reserved paths unchanged,
  the index empty. The run is accepted: Change 10 names the file, and `compare --git` must exit 0.
