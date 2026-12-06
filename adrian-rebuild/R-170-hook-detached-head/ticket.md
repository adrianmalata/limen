<!-- PL: Ticket R-170 (A-101, D-233): hak na `main` z R-156 uznaje zapis HEAD nowego, odłączonego worktree
(`git worktree add --detach`, spawn recenzji i przebieg kryteriów) za ruch `main` i odrzuca go w procesie sesji,
więc od a0.6.0 żadna recenzja nie startuje z koordynatora. Zmiana: hak ocenia tylko to, co naprawdę przesuwa
`refs/heads/main`; test spawnu recenzji z sesją i zainstalowanym hakiem pada przed zmianą. Stan: napisany 6.12
wieczorem przez `limen-rebuild-85` przy wdrożeniu a0.6.0; idzie jako PATCH a0.6.1. -->

# R-170 A review's detached worktree passes the hook on `main`

## Problem

At a0.6.0's seat window (2026-12-06, step 6.3, the scratch project) a coordinator's review spawn failed at launch with
`GIT_FAILED` (exit 4, no model turn): the hook on `main` (R-156) refused the git step, "main moves only through a
Limen command" (A-101). The hook's body (`src/project/main-guard.ts`, `mainGuardText`) judges a line whose ref is
`HEAD` while `git symbolic-ref --quiet HEAD` names `refs/heads/main`. `addDetachedWorktree` (`src/project/git.ts`,
`git worktree add --detach <path> <ref>`), which a review spawn (`src/job/spawning.ts`) and a criteria run
(`src/job/criteria-runs.ts`) call, writes the new worktree's `HEAD` from the process in the main checkout, so the hook
resolves the main checkout's `HEAD`, reads the line as a move of `main`, and refuses it in a process that carries
`LIMEN_SESSION` (a coordinator's and every job's). A worktree on a new branch (`addNewWorktree`, `-b`) is a symbolic
ref's creation, whose `ref:` value the hook skips, so the worker started. The same reading makes the hook refuse
`git checkout --detach` in the main checkout, which writes `HEAD` itself and leaves `refs/heads/main` where it is
(R-156 Open point 6, step 6.7). No test spawned a review from a session with the hook installed. Rules: z. 14, z. 31;
T-01, T-22.

## Change

1. `src/project/main-guard.ts`, `mainGuardText`: a line moves `main` only when it moves `refs/heads/main`. Decide the
   rule from git's own transactions, with tests against the repository's git (prepared state, a process with
   `LIMEN_SESSION` and no `LIMEN_MAIN_BY`): first, whether every move of `main` through `HEAD` (a commit, an amend, a
   `reset --hard` to an earlier commit, a fast-forward merge, each in the main checkout on `main`) carries a
   `refs/heads/main` line; if it does, the hook judges only `refs/heads/main` lines and drops its `HEAD` branch; if
   one does not, keep a `HEAD` line only where the transaction gives no `refs/heads/main` line and `HEAD` is not being
   written detached, and say in `## Decisions` why. The hook's comments and the function's JSDoc say which lines it
   judges and why another worktree's `HEAD` and a detached `HEAD` are no move of `main`. The refusal words stay as
   they are (R-085's).
2. `test/project/main-guard.test.ts`: from a session process with the hook installed, `git worktree add --detach
   <path> <commit>` passes and makes the worktree; `git checkout --detach HEAD~1` passes and `refs/heads/main` stays;
   the hand commit, the amend and the move back stay refused, as before. The two new cases fail before the change.
3. A spawn-level test, in the test file that holds the review spawn's tests (`test/job/spawning.test.ts` or the file
   the implementer finds them in): a review spawn from a session, with the hook installed in the plant's project,
   creates its detached worktree and starts; it fails before the change with the hook's refusal.
4. Migration: `limen init` and `limen migrate` replace a hook of Limen's whose text differs (`stale`,
   `installMainGuard`); a test reads a0.6.0's hook text (a fixture holding it verbatim) as `stale` and checks that
   `limen migrate` replaces it with the new text, so a project of the seat gets the fix by one `limen migrate`.
5. Every doc sentence that says the hook judges `HEAD` while it names `main` (`docs/`, `templates/manual.md`, the
   hook file's comment) says what the hook judges now. `adrian-rebuild/tools/seat-check.mjs` and
   `test-seat-check.mjs` may cite the hook's subjects (D-229): change a citation only if its subject is renamed, and
   step 6.7's detach line already expects a pass.

## Out of scope

- The failed review record's "git is not on PATH" (A-101's last sentence): its cause is not known yet; the main
  session opens its own finding once the record is read.
- The hook's refusal words and `next` lines (R-085), the coverage rule, the hold step.
- Any change to how a review or a criteria run makes its worktree.

## Acceptance

- AC-1: `node --test test/project/main-guard.test.ts` → exit 0.
- AC-2: `node --test test/job/spawning.test.ts` → exit 0 (or the file of the spawn-level test, named in `outcome.md`).
- AC-3: `node --test test/cli/migrate.test.ts` → exit 0.
- AC-4: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-170.fails
  test/project/main-guard.test.ts test/job/spawning.test.ts test/cli/migrate.test.ts
  test/cli/migrate/reference-transaction-a0.6.0` → exit 0 (the new tests fail at `HEAD` before the change, the
  migrate test on its reason, since the tool copies only the paths it is given); its run in `outcome.md` →
  `## Fails before`.
- AC-5: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-170.gate` → exit 0.
- AC-6: `npx biome check --error-on-warnings src/project/main-guard.ts test/project/main-guard.test.ts` → exit 0;
  `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-7 (judgment): from a session the hook still refuses a hand commit, an amend and a move back of `main`, lets a
  detached worktree and a detached `HEAD` pass, and its comment names the lines it judges.

## Migration

The hook file lives in each project's `.git/hooks/reference-transaction` (or where `core.hooksPath` points). On the
seat, after a0.6.1's deployment, `limen migrate` in each project replaces a0.6.0's text (`hook on main: …`); until then
a0.6.0's hook stays and refuses review spawns. Test: Change 4. Reverse: a0.6.0's deployment and `limen migrate` write
the old text back.

## Risk

A move of `main` that git reported only as a `HEAD` line would pass a session's process unrefused; the tests of
Change 1–2 cover the moves Limen's sessions make, and the hook stays a mistake guard: the owner channel's coverage
rule holds any commit no rule covers (`docs/seat/README.md` → A run). The seat's git is 2.53, the laptop's 2.56; a
behaviour that differs between them shows at step 6.8's review spawn and 6.7's block `guard`.

## Rollback

`git revert $(git log --format=%H --grep='^R-170:' adrian-rebuild)`; on the seat, the previous tag's deployment and
`limen migrate` in each project.

## Decisions

- 2026-12-06 (1) Settled by `limen-rebuild-85` under D-183 (engineering, Adrian's to overturn): the fix is in the hook,
  not a pass on `addDetachedWorktree`. A pass (`LIMEN_MAIN_BY` on the worktree call) would mark a call that moves no
  `main` as a Limen move of `main`, would still meet the hook's "not forward" test whenever the candidate does not
  descend from `main`'s tip, and would leave `git checkout --detach` refused; the hook's own rule is the one place
  that is wrong.
- 2026-12-06 (2) D-233: a PATCH a0.6.1 alone with this ticket, deployed in the same seat window as a0.6.0 (Adrian:
  "robimy dzisiaj do końca etapu 6 wszystko").
