<!-- PL: Specyfikacja naprawy narzędzia kontroli seata (`tools/seat-check.mjs`): polecenie uruchamiane jako inne konto
(przez `runuser`) bez podanego katalogu roboczego dziedziczy katalog roota i pada, gdy to konto nie może do niego
wejść, jak `find` z 5.23 w bloku `owner` uruchomionym z `/root`. Kształt ticket.md dla recenzji rebuild-reviewer
(forma D-105), bez numeru R-NNN, bo dotyczy narzędzi przebudowy. Stan: napisany 3.12 przez sesję główną
`limen-rebuild-70` w trakcie wdrożenia a0.5.0 (D-196 (2)); recenzja w review.md, wynik w outcome.md. -->

# The seat check runs another account's command in a folder that account can enter

## Problem

`plan.md` → `## Deployment` → After stage 5: "a false `FAIL` of the tool itself is a `Tools:` commit before that block
runs again". `plan.md` → `## State` → "`limen-rebuild-69`" records one, quoted: "block `owner`'s 5.23 `find` as the
agents' account inherits root's working directory and exits 1 ("Failed to restore initial working directory:
/root"), since `runAs` passes no `cwd` (`runAs` and `asAgents` in `adrian-rebuild/tools/seat-check.mjs`); run from
`/`, it passes."

Facts at `bca9775`:
1. `runAs` (`adrian-rebuild/tools/seat-check.mjs:599-614`) and `runWith` (`:617-618`) hand their `cwd` argument to
   `run` (`:581-591`) unchanged, and the real system's `run` passes it to `spawnSync` (`:397-407`); with `cwd`
   undefined, the child starts in the tool's own working directory, which is root's shell's.
2. `runuser` keeps that directory; a program that changes directory and restores it (GNU `find` does, `:1434-1445`
   for 5.23) fails when the account may not enter root's directory, such as `/root` (mode 0700 on Ubuntu).
3. The tool runs as another account through `runWith` only: through `runAs` (`:613`; the agents' account, the
   bridge contract among its commands, `:1757`, and the GitHub poller's account) and directly for Claude Code's
   `--version` (`:1546`).
4. The test's fake keys each answer by account, cwd and argv (`adrian-rebuild/tools/test-seat-check.mjs:154`,
   `${who}@${cwd ?? "-"} …`), so a command run with no cwd is answered under `-` today.

Rules: z. 1 (a check that fails for the tool's own reason is no evidence), D-196 (2) (a false `FAIL` is a `Tools:`
fix with its test and a review).

## Change

1. `adrian-rebuild/tools/seat-check.mjs`: every command run as another account (through `runWith`) runs in `/` when
   its caller names no folder; a caller's folder is kept. Root's own commands are unchanged. The Polish summary
   follows where it describes how commands run.
2. `adrian-rebuild/tools/test-seat-check.mjs`:
   - a test that fails at `bca9775`: a block run with the fake shows every command behind `runuser` asked with a
     folder, `/` for those whose check names none, among them 5.23's `find` of block `owner`;
   - the fixtures that answer another account's command with no folder answer it in `/`, so every existing test
     passes unchanged in what it checks;
   - the Polish summary follows.

## Out of scope

- The other open points of `evidence/seat-checks-a0.5.0/outcome.md` (2, 11, 13, 14, 15): each waits for a seat run
  that shows it.
- The seat's copy: `/opt/limen` holds the tool of `a0.5.0` until the next deployment, so until then every block runs
  from `/` (`plan.md` → `## State`).

## Acceptance

- AC-1: `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0, every test passing.
- AC-2 (judgment): the new test fails on the tool of `bca9775` and passes after the change (the main session ran both;
  `outcome.md` → Fails before).
- AC-3: `npx biome check --error-on-warnings adrian-rebuild/tools/seat-check.mjs adrian-rebuild/tools/test-seat-check.mjs`
  → exit 0.
- AC-4: `node adrian-rebuild/tools/check.mjs` → exit 0.

## Migration

None.

## Risk

- A check that relied on root's working directory as another account's: none names a relative path; a command that
  needs a folder passes its own (`cwd`), which the change keeps.

## Rollback

`git revert` of the `Tools:` commit that holds this folder.

## Decisions

- 2026-12-03, settled by the session under D-183 and D-186 (`limen-rebuild-70`): `/` rather than the account's home,
  since every account may enter `/`, while the GitHub poller's or the owner channel's home may be missing or closed to
  its own account; no check reads a relative path, so the folder changes no answer.
