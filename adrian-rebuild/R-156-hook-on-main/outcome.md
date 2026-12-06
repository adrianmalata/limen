<!-- PL: Wynik R-156 (T-22 (3), T-34 (4), D-182, D-214, D-215, D-224), szkic implementera z nocy 5/6.12. Nowy moduł
`src/project/main-guard.ts` pisze hook `reference-transaction`, który w procesie sesji Limen (`LIMEN_SESSION`) odmawia
ruchu `main` bez komendy Limen (`LIMEN_MAIN_BY` tylko w env wywołań gita, które ruszają `main`) i każdego cofnięcia
poza krokiem hold; instalują go `limen init` i `limen migrate`, a `limen status` nazywa brak, starą wersję albo obcy hook.
Blok `diverged` nazywa opublikowany commit i dzwoni raz jako `publish:diverged`; naprawę opisuje `docs/seat/README.md`.
Stan: zamknięty — bramka 3064/3064, `fails-before` zaliczony (przebieg przyjęty po D-226), recenzja rundy 1 PASS. -->

# R-156 outcome: a hook on `main` refuses a commit no Limen command made and a rewrite of `main`

## Done

1. `src/project/main-guard.ts` (new): `mainGuardText()` builds the POSIX `sh` hook from the module's constants and the
   three shapes of `src/project/owner-files.ts` (now exported: `OWNER_FOLDERS`, `ROOT_FILES`, `ANY_DEPTH`). First
   lines `#!/bin/sh`, `# limen main guard`, then the comment that it is a mistake guard, not a boundary. The body reads
   stdin to the end (`input=$(cat)`), exits 0 unless `$1` is `prepared`, exits 0 when `LIMEN_SESSION` is empty, then
   reads only lines of `refs/heads/main`, or `HEAD` while `git symbolic-ref HEAD` names `refs/heads/main`, whose values
   are object ids (a symbolic ref's `ref:` values are skipped) and differ. It refuses (exit 1) when `LIMEN_MAIN_BY` is
   empty, or the move is not forward (new is zero, or `git merge-base --is-ancestor old new` fails) unless
   `LIMEN_MAIN_BY` is `hold`; two stderr lines, the ticket's words, then `next:` by the first case that holds (one
   ticket's folders in `planned/`/`active/` → `limen ticket commit FNNN`; a merge whose second parent is the tip of
   `limen/<id>` → `limen land <id>`; an owner file → the land-owner step; a deletion → `limen status`; else
   `limen ticket new "<what becomes true>"`). `mainGuardState()` gives `installed` / `missing` / `stale` / `foreign`
   (with `foreign: "hook" | "tree"`) at `git rev-parse --path-format=absolute --git-path hooks/reference-transaction`
   (new `gitHookPath` in `src/project/git.ts`); `installMainGuard()` writes it with `atomicWrite`, mode 0755, the
   folder made when git made none, replaces the old Picture watch file and an older guard, keeps the current one, and
   refuses a foreign file (`MAIN_HOOK_FOREIGN`) or a hooks folder inside the working tree (`MAIN_HOOK_IN_TREE`).
2. `src/config.ts`: `LIMEN_SESSION` (transport, reader `engine`; `coordinator` in `COORDINATOR_SETS`, `job` in
   `JOB_SETS`) and `LIMEN_MAIN_BY` (transport, new reader `git`), each documented as a mistake guard's variable
   (A-029). `MAIN_MOVERS` / `MainMover` name the nine commands; `mainMoveEnvironment(by)` is the one place that gives
   `LIMEN_MAIN_BY`, to the git call only. `WrapperValues` cannot name it, and `engineEnvironment` now drops every
   transport name whose reader is not `engine`.
3. `src/project/git.ts`: `mergeCommit(…, by)` and `moveHead(…, by)` pass `mainMoveEnvironment(by)` to `git()`. Callers
   name their command: the land's merge (`land`), the close (`CloseRequest.by`: `land` / `ticket done`, through
   `applyTicketClose` and `MoveWords`), `HeadCommit.by` in `commitOnHead` (`ticket start`, `ticket drop`,
   `ticket commit`, `migrate`), `MainMove.by` in `moveMain` (`replay`, `land-owner`, and `hold` for the hold step's
   move back, the only one).
4. `limen init` (`src/project/setup.ts`) checks the hook's place before it writes anything, installs it after the
   project files and prints `created <path> (the hook on main)`, `replaced <path> (the hook on main)` or `kept <path>`;
   its `next` is unchanged. `limen migrate` (`src/job/migration.ts`) reads the place before its first write, refuses a
   foreign one, installs it right after the tickets' commit, and reports one line (`wrote`, `replaced`, `is current`;
   with `--dry-run` `would write`, `would replace`, `refused: …`; a non-Git folder: `none`). Both codes are declared
   in `src/registry.ts`. The header of `src/project/setup.ts` and `docs/setup.md` → What `limen init` does say that
   init writes one git hook, the guard on `main`, and no file that loads Limen's Pi hooks.
5. `src/project/leftovers.ts`: the `.git/hooks/reference-transaction` entry is gone; its two tests in
   `test/project/leftovers.test.ts` (the path in the rejected list, the marker-path test) went with it.
6. `limen status` (`src/project/summary.ts`): for a Git project whose guard is `missing`, `stale` or `foreign`, a line
   naming it and an indented `next:` line (`limen migrate`, or for `foreign` the install's step).
7. `publish:diverged`: `judgeTips` gives a `diverged` block `sha: base`; `seat/alerts.ts` keeps `uncovered-commit` silent
   for `diverged` and rings `<project> publish:diverged <sha12>` once per block after `BLOCKED_AFTER` runs, keyed as
   `uncovered-commit` is; `hold`'s refusal of `diverged` keeps its words and its `next` is now `repair the agents' main
   as docs/seat/README.md → The owner channel → Repair of a diverged main says` (line count of
   `seat/owner-channel.ts` unchanged). `docs/seat/README.md`: the alerts lines, the run's `diverged` sentence, the forced
   command's `diverged` sentence and a new `### Repair of a diverged main`. The comments of `CopyBlock` / `CopyState`
   (`src/project/published-copy.ts`) and the registry entry `held-commit-runs` (`src/limit-registry.ts`, its table row
   in `docs/setup.md`) name `publish:diverged` too.
8. `templates/manual.md` → Own work: the four sentences go; the new sentence on `main`, the hook and publication opens
   the paragraph; R-157's two sentences and the section's marker stay. The golden
   `test/runtime/context-message/owner-facing-coordinator.md` was rewritten with `node --test
   test/rewrite-references.ts`; T-09's budget test stays green.
9. Tests: new `test/project/main-guard.test.ts` (25 tests); changed `test/cli/init.test.ts`, `test/cli/migrate.test.ts`,
   `test/cli/status.test.ts`, `test/config.test.ts`, `test/project/coverage-rule.test.ts`,
   `test/seat/owner-channel.test.ts`, `test/seat/alerts.test.ts`, `test/project/leftovers.test.ts`,
   `test/cli/replay.test.ts` (the repair walk), and the call sites the new parameters reach (`test/project/git.test.ts`,
   `test/project/lanes.test.ts`), the session marker in exact environments (`test/s1-spawn.test.ts`,
   `test/seat/coordinator.test.ts`) and the removal line of `picture watch` (`test/cli/old-names.test.ts`).
10. `adrian-rebuild/tools/seat-check.mjs` (D-222 (3)): the two citations of `seat/alerts.ts` whose lines this change
   moved follow them (`:86` → `:91`, `REPORTED`; `:643` → `:669`, the state file's exit 4), and its PL summary says so.

## Proof

All from the repository root on the laptop, 2026-12-06.

| Command | Exit | Result |
| --- | --- | --- |
| AC-1: `node --test test/project/main-guard.test.ts test/cli/init.test.ts test/cli/migrate.test.ts test/cli/status.test.ts test/config.test.ts test/project/leftovers.test.ts test/project/coverage-rule.test.ts test/seat/owner-channel.test.ts test/seat/alerts.test.ts test/runtime/context-message.test.ts` (with `--test-concurrency=4 --test-timeout=180000`) | 0 | 427 tests, 427 pass, 0 fail |
| `node --test --test-concurrency=4 --test-timeout=180000 test/registry.test.ts test/structure.test.ts test/limit-registry.test.ts test/templates.test.ts test/s1-spawn.test.ts test/seat/coordinator.test.ts test/cli/old-names.test.ts test/cli/replay.test.ts test/project/git.test.ts test/project/lanes.test.ts test/references.test.ts test/help.test.ts test/cli/land.test.ts test/cli/ticket.test.ts test/cli/sweep.test.ts test/seat/land-owner.test.ts test/cli/land-refusals.test.ts` | 0 | 492 tests, 492 pass, 0 fail |
| `node --test adrian-rebuild/tools/test-seat-check.mjs` | 0 | 300 tests, 300 pass |
| AC-2: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-156.fails` | 0 | at HEAD 397 tests, 369 pass, 28 fail (below) |
| `npx tsc --noEmit` | 0 | no output |
| AC-4: `npx biome check --error-on-warnings .` | 0 | 443 files, no fixes |
| AC-4: `node adrian-rebuild/tools/check.mjs` | 0 | `0 errors` |
| AC-5: `git grep -n -e 'do it yourself' -e 'Inline work ends committed' -- templates/manual.md` | 1 | no match |
| AC-6: `git grep -n 'limen picture watch' -- src/project/leftovers.ts` | 1 | no match |
| AC-3: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-156.gate` | — | not run, D-161 (a): the main session runs it |

## Fails before

`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-156.fails` → exit 0, `fails-before:
test/cli/init.test.ts, test/cli/migrate.test.ts, test/cli/old-names.test.ts, test/cli/replay.test.ts,
test/cli/status.test.ts, test/config.test.ts, test/project/coverage-rule.test.ts, test/project/git.test.ts,
test/project/lanes.test.ts, test/project/leftovers.test.ts, test/s1-spawn.test.ts, test/seat/alerts.test.ts,
test/seat/coordinator.test.ts, test/seat/owner-channel.test.ts, test/project/main-guard.test.ts fail at HEAD (exit 1)`.
The mechanism's tests fail for the expected reasons:

```text
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '…/src/project/main-guard.ts' imported from …/test/project/main-guard.test.ts
✖ test/project/main-guard.test.ts
(the same for test/cli/init.test.ts and test/cli/migrate.test.ts, which import the module)
✖ a candidate the published tip is no ancestor of is diverged: the target stays and the block names the published tip
✖ a diverged agents' main holds publication with the reason diverged at the published commit and is no failure
✖ a new commit on a diverged agents' main keeps the block and its first time, and counts one more run
  actual:   { sha: 'fab3a6f0…', reason: 'diverged', since: '2026-12-02T10:01:00.000Z', runs: 1 }
  expected: { sha: 'b22eff73…', reason: 'diverged', since: '2026-12-02T10:00:00.000Z', runs: 2 }
✖ hold refuses with exit 1 and writes nothing for a diverged block, and names the repair of a diverged main
  'refused: 08236bbf… is not ee27422c999c, the commit that holds synchronizer\nnext: hold synchronizer ee27422c999c\n'
✖ R-156: a diverged block sends one publish:diverged line with the published commit once a second run found it, and no uncovered-commit line
✖ limen status lists the files the cut Picture viewer and map jobs left, and names the map watch's hook as an out-of-date hook on main
✖ limen status names a missing hook on main with limen migrate, and says nothing of one that is installed
✖ the repair of a diverged main takes it from diverged to covered: a held branch, main back with the checkout, and a session's replay
✖ A-029: LIMEN_MAIN_BY reaches no job's wrapper or engine and no coordinator, and only the git call that moves main gets it
✖ D-224: a job's wrapper and engine hold LIMEN_SESSION=job whatever their spawner holds, the coordinator's marker included
ℹ tests 397  ℹ pass 369  ℹ fail 28
```

The 28 include `T-10: every line of an open question in limen status …` of `test/cli/status.test.ts`, known to fail
through `fails-before.mjs` (A-100, R-168), which passes in the AC-1 run above.

The main session's runs (AC-2, AC-3) on the final tree, after D-226 accepted the run: the same `fails-before.mjs`
command → exit 0, fifteen files at `HEAD` `41876f07`, 397 tests, 369 pass, 28 fail (A-100's status test among them,
again, the eighth such run of the night); `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-156.gate` → exit 0, 3064 of 3064 tests in 809 s (the previous ticket's gate: 775 s),
and 745 of 745 of `adrian-rebuild/tools` (D-213), `test-seat-check.mjs` with the moved citations among them.

## Deviations from the ticket

1. **Repair step (1) names the held branch for the first commit past the published one, not for the agents' tip.**
   `docs/seat/README.md` says `<sha12>` is the first line of `git rev-list --first-parent --reverse <agents' tip>
   ^<published commit>`, which is the agents' tip itself when only the tip was rewritten (the a0.5.2 case). Reason: the
   branch's name marks its commit as held, and rule (1) covers no land that brought a held commit (R-134 Decision 14).
   Named for the tip, a covered land made after the rewrite is the held commit itself, so `limen replay` recreates
   nothing; checked by running the walk test with the tip's name: `main` stayed at the published commit and the later
   land's replay was missing (`'replay fdb50b76…'` expected, `''` got). With the ticket's naming, step (3) would not
   "put the covered commits back" in that case.
2. **Repair step (2) also brings the checkout along**: after `git update-ref refs/heads/main <published> <tip>`,
   `git update-index -q --refresh` and `git read-tree -m -u <tip> <published>`, the two commands that `CHECKOUT_BEHIND`
   already gives (`src/project/main-move.ts`). Without them `limen replay` refuses: the walk test without them gave
   `{"class":"refused","code":"UNCOMMITTED_OVERLAP","next":"limen replay limen/held/a6cbae863028"}`.
3. **The install's refusal keeps `next` a Limen command.** The final line's `next` must be `null` or a Limen command
   (T-37, D-046; `test/final-line.ts`), so `next` is `limen init` / `limen migrate`, and the ticket's step goes into the
   message: `…; chain or move your own reference-transaction hook, then run limen init` (or `limen migrate`). The codes
   are `MAIN_HOOK_FOREIGN` and `MAIN_HOOK_IN_TREE`, declared by `init` and `migrate` and tested with the shared
   snapshot (T-28 (1), T-38).
4. **`limen status` gives the guard two lines**, a line naming it and `  next: …`, since the foreign case's `next`
   (77 characters) on one line with the path passes T-10's 100 characters.
5. **`limen init` prints `replaced <path> (the hook on main)`** for a stale file (the ticket lists `created` and
   `kept`).
6. **The hook reads the ref when git gives the zero id as the old value**: git passes the zero id for an update whose
   caller named no old value (`git update-ref -d refs/heads/main` passed the first version of the hook; the deletion test
   caught it). The hook takes the ref's value before the transaction then; a ref that does not exist keeps zero
   (creation, forward).
7. Consequences of the change outside the files `## Change` names: `src/old-names.ts`'s `picture watch` line said
   `limen init --drop-leftovers removes it`, false once the leftover entry went; it now says `limen migrate replaces it
   with the hook on main`. `src/limit-registry.ts` `held-commit-runs` and its table row in `docs/setup.md` name
   `publish:diverged`. `docs/commands.md` describes the init line, the migrate line and the status lines.
8. Test placement: the Limen commands that pass with the marker are tested in `test/project/main-guard.test.ts` for
   `ticket commit`, `ticket start` and `land` (merge and closing commit); `replay` with the marker is the third step of
   the repair walk in `test/cli/replay.test.ts`, which holds the held-branch fixture. The hold step's move back is tested
   through `moveMain` with `by: "hold"`, the one mover the hold step uses, not through a whole seat sweep.
9. The hook file's own comment carries no rebuild identifiers (T-22, A-029), since a project's reader cannot resolve
   them; the module comment and `docs/setup.md` carry the sources.

## Open points

1. **For gate 5.6 (the session's words):** the refusal says "your files and the index are kept". That holds for a
   commit, an amend, `update-ref` and a merge; for `git reset --hard` and a rebase git rewrites the files and the index
   before the ref transaction, so the hook keeps them as git left them, not as they were.
2. `templates/manual.md` still says, outside Own work, "Before an ordinary `git merge`, run `limen ticket check`"
   (Spec keeper, marked `removed by R-066`) and "Recover from a bad merge with `git log` and `git reflog` … because a
   land is an ordinary Git merge" (Recovery); a session's hand merge or reset of `main` is now refused. Not in this
   ticket's Change 8.
3. `adrian-rebuild/tools/seat-check.mjs` cites `seat/owner-channel.ts:1274`, `:1312-1326`, `:1379-1387` and
   `test-seat-check.mjs` cites `:1373-1381`, which were off by 7 lines before this ticket (the shell set is now at 1281);
   this change does not move them (its `owner-channel.ts` edits keep the line count), so they stay for a citation fix.
4. The hook skips a line whose values are not object ids. Git 2.46+ reports a symbolic ref's update as `ref:<target>`;
   an older git that reported a branch switch on `main` as a `HEAD` line with object ids would see it as a move of
   `main`. The local git passes the switch test; the seat's git version is the seat check's to confirm.
5. The seat check (D-215 (3), out of scope) runs by day as a `Tools:` change; it should cover the cases above on the
   seat's git and account.
6. Review round 1's note 1 (guessed, not run): a session's `git checkout --detach <older sha>`, `git checkout <tag>` or
   `git bisect` while `HEAD` names `main` is probably refused as taking a commit off `main`, since git reports the
   detach as a `HEAD` line while `HEAD` still names `refs/heads/main` at `prepared`. Outside Limen's flows (the
   coordinator's checkout stays on `main`; a review's worktree is detached apart), so the seat check of point 5 adds a
   detach in the coordinator's checkout; a refusal found there is a fix ticket.

## Unmeasured

- `unmeasured` M-05: whether the coordinator stops committing by hand and the refusal's `next` teaches it (T-34 (4)),
  the same-task runs.
- `unmeasured` M-10: the hook's cost on every ref transaction of a project, job worktrees included; in the suite it
  starts `sh` and `cat` on each ref transaction of a plant and exits before any git call when no session marker is
  set, so the gate time at the stage tag shows it.
- `unmeasured` (no M-NN; the seat check of D-215 (3)): the hook in the seat's projects under the agents' account, a
  session's hand commit and amend refused there, `ticket commit` passing, and `publish:diverged` on the phone.
