<!-- PL: Specyfikacja narzędzia kontroli seata etapu 5 (`tools/seat-check.mjs`): kontrole kroków wdrożenia a0.5.0
zebrane w dziesięć bloków, każdy uruchamiany jednym poleceniem przez roota na seacie, z jednym wynikiem do wklejenia
(D-160 (3)), tylko do odczytu, sprawdzone na atrapach w teście (D-160 (2)). Forma D-105 (commit `Tools:`), bez numeru
R-NNN; implementuje `rebuild-implementer`. Stan: napisany 3.12 przez sesję główną `limen-rebuild-68` przy zamknięciu
etapu 5; wynik w outcome.md, recenzja w review.md. -->

# The seat checks of stage 5 as one script per block

## Problem

`plan.md` → `## Decisions` → D-160, quoted: "(1) a stage's deployment and seat checks are apart from its measurements
(M-NN) [...] (2) before the seat window, every seat tool that the stage's checks or measurements run (the same-task
runner, M-02's command, the block scripts of (3)) runs against the stage's tag on the fake engine, so a change of
format such as R-021's is found on the laptop; (3) the seat checks of one block are one script, tried on stubs, that
Adrian runs once and whose one output he pastes, instead of one step at a time. Check: `## Stages` → Closing a stage,
steps 2 and 5; `## Deployment` → After stage 5 (a0.5.0), written in this form at the close of stage 5."

Its cause, in D-160: a0.4.0's deployment took about 17 hours of work over two days, one step at a time.

Facts at `0d2fbe4`:
1. `plan.md` → `## Deployment` → `### After stage 5 (a0.5.0)` holds 25 steps (5.0–5.24) as prose, each to be run and
   reported one at a time; `### Every tag` holds 0.1–0.7. No script checks any of them.
2. `facts.md` in this folder splits every step into its parts, each ACTION (Adrian does or decides), AUTO (a command or
   a file read decides, with no judgement) or LOOK (his eyes or a model's behaviour), with the account each runs as,
   the command, the expected result and the code behind it (`path:line`); its sections "Order constraints and what each
   step needs", "Inputs only the seat knows, and where the seat records them", "Existing subcommands that already
   verify something" and "Facts not established".
3. The seat records most inputs itself (`facts.md` → Inputs): the agents' account as the owner of each checkout, the
   owner channel's account as `User=` of its unit, the projects as root's owner entries
   `/etc/limen/owner/<project>.checkout` after 5.1, a project's id from its real path. The scratch project of 5.15 and
   5.24 is recorded nowhere.
4. The seat's tools are TypeScript run directly by Node (D-010), and the tag's tree is checked out in `/opt/limen`
   (`## Deployment` 0.2), so a tool in `adrian-rebuild/tools/` of the tag is at
   `/opt/limen/adrian-rebuild/tools/` on the seat after 5.0.

Rules: z. 1 (no false success: a check that cannot run is a FAIL, not a PASS), z. 2 and z. 14 (the code decides
pass and fail, not the reader), z. 31, T-02 (exit codes as failure classes), T-25 (1) (one source for a path or a
name), T-29 (a test fails for one reason), D-010, D-160.

## Change

1. `adrian-rebuild/tools/seat-check.mjs` (new; Node ESM, no dependency), run on the seat as root:
   `node /opt/limen/adrian-rebuild/tools/seat-check.mjs <block> [--scratch <checkout>]`.
   - The ten blocks below, in the order of the seat window; each covers the AUTO and LOOK parts of the steps it names
     (`facts.md`), and no ACTION part, which stays in the plan's step text:
     1. `before` (before 0.2): 0.1, 5.22 part 1, the preconditions of 5.1 (owner-file edits committed:
        `limen migrate --dry-run` clean in each project, run as the agents' account).
     2. `deploy` (after 0.2 and the hand-run of a0.5.0's new verification): 5.0 / 0.2 (`/opt/limen` detached at the
        tag, clean), the verifications `deploy.ts` names at `0d2fbe4` (`seat/deploy.ts:91-94`).
     3. `owner` (after 5.1): 5.1, 5.2, 5.23 parts 1–2 (each project's copy exists, the agents' account reads it and
        cannot write it).
     4. `engine` (after 5.3 and the coordinator's route file): 5.3, the route file `/etc/limen/coordinator-route.json`
        (`seat/units.ts:23`), the root-owned parts of 5.20.
     5. `account` (after 5.5–5.7, before the coordinators start): 5.5, 5.6, 5.7.
     6. `coordinator` (with each project's coordinator started by 5.4 and one job run): 0.3, 0.5, 5.4, 5.8, 5.9, 5.10,
        5.12, 5.13, 5.14, 5.18 part 1, 5.19, the rest of 5.20, 5.21, 5.23 part 3.
     7. `egress` (after 5.16 and the coordinators' restart from a new login shell): 5.16, 5.18 part 2.
     8. `github` (after 5.17; only where the module is connected): 5.17, 5.22 parts 2–4.
     9. `publish` (with Adrian's `hold` and `land-owner` from his own machine between its runs; `--scratch` required):
        5.15, 5.24.
     10. `reboot` (after 5.11's reboot): 5.11.
   - Output, one line per check: `PASS <step> <what was checked>`, `FAIL <step> <what>: <what was found>`, or
     `LOOK <step> <what Adrian looks at, where, and what he expects>`; then one last line
     `seat-check <block> at <HEAD of /opt/limen>: <n> pass, <n> fail, <n> look`. Adrian pastes the whole output.
   - Exit codes: 0 when no line is `FAIL`; 1 when one is; 2 for a usage error (unknown block, a missing or unexpected
     `--scratch`), with the usage naming the ten blocks; 4 when it cannot run at all (not root, `/opt/limen` not a
     checkout), with one line naming why.
   - Read-only: it never starts, stops, installs, enables, writes, moves or removes anything on the seat, never runs
     `seat/coordinator.ts start` (5.4's second start is a LOOK line), never reads a token's or a key's contents (only
     its mode, owner and presence), and prints an environment variable's value only when the step checks that value
     (`DISABLE_UPDATES`). Every command it runs is on one list in the module (`READ_ONLY`), which the test holds it to.
     A check whose command cannot run, or whose output it cannot read, is a `FAIL` naming that, never a `PASS`.
   - Inputs from the seat itself (fact 3), never as flags; a value the seat does not record and a check needs is a
     `FAIL` naming where it should be (for example a missing owner entry), except the scratch project (`--scratch`).
   - Paths, unit names, file modes and codes come from the tag's own modules by import where a module exports them
     (`seat/units.ts`, `src/project/published-copy.ts`, `src/platform/engine-install.ts`, ...), else a literal with a
     comment naming its source `path:line`.
   - A command run as another account goes through one function (for example `runuser -u <account> --`), with the
     account's user manager reached the way `facts.md` names for `systemctl --user`.
   - The Polish summary at the top (`/* PL: … */`).
2. `adrian-rebuild/tools/test-seat-check.mjs` (new): the module's checks run against a fake system (files with
   mode, owner and link or content; accounts and groups; commands with their exit code and output), never the
   machine's: for each block a seat where every check passes (exit 0, no `FAIL`), and for each AUTO check a seat that
   differs only in what that check reads, where that check alone fails (exit 1, its `FAIL` line); a command off
   `READ_ONLY` fails the test; the usage and not-root cases; the summary line. Table-driven where it keeps each case
   one reason (T-29).

## Out of scope

- The text of `plan.md` → `## Deployment` → After stage 5 and its corrections (`facts.md` → Facts not established 1, 7,
  11; the order of 5.16): the main session writes them from `outcome.md`.
- Running anything on the seat; the measurements (M-NN) as root's services (D-160 (1)).
- Blocks of other stages: the next close adds its own.
- The ACTION parts of every step.

## Acceptance

- AC-1: `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0.
- AC-2: `npx biome check --error-on-warnings adrian-rebuild/tools/` → exit 0.
- AC-3: `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-4: `node adrian-rebuild/tools/seat-check.mjs` → exit 2, and its stderr names each of the ten blocks.
- AC-5: `node adrian-rebuild/tools/seat-check.mjs owner` run by a user other than root → exit 4, with one line saying
  it runs as root.
- AC-6 (judgment): every AUTO part of `facts.md` for 0.1–0.3, 0.5 and 5.0–5.24 is a check of its block, and every
  LOOK part a `LOOK` line; a part left out is named in `outcome.md` with its reason (for example a fact
  `facts.md` could not establish).
- AC-7 (judgment): each AUTO check's test fails for one reason, and the `READ_ONLY` test fails when a check runs a
  command off the list.

## Migration

None.

## Risk

- A check that reads the seat differently from the code it cites gives a false `FAIL` on the seat; Adrian pastes the
  output, the main session reads it, and a fix is a `Tools:` commit before the next run of that block.
- A command run as root on the seat; the read-only list bounds what it may run.

## Rollback

`git revert` of the `Tools:` commit that holds this folder.

## Decisions

- 2026-12-03, settled by the session under D-183 and D-186 (`limen-rebuild-68`): one Node tool with ten blocks rather
  than ten scripts or shell (D-010: no shell on the seat; one module keeps the runner, the output and the read-only
  list in one place); the tool lives in `adrian-rebuild/tools/`, so the tag carries it to `/opt/limen` and Adrian runs
  no pasted text; it checks and never acts, so the ACTION parts and every secret stay with Adrian; inputs come from
  what the seat records, so the command line has no seat details.
- 2026-12-03, settled by the session under D-183 and D-186 (`limen-rebuild-68`), after the implementer's `DONE`: its
  deviations 1–8 (`outcome.md` → `## Deviations from the ticket`) are accepted, each for its own reason: the tool
  reaches `/opt/limen` only with the tag, so `before` runs after 0.2; a part moves to the block whose state it needs
  (5.3 items 6–7 and 5.23 part 2 to `coordinator`, 5.23 part 3 to `publish`); 5.18's parts as it split them;
  `coordinator` runs while a job runs; `deploy` runs both of `deploy.ts`'s verifications itself, so 0.2 loses the
  hand-run; `test -r` for 5.4 item 9; the AUTO parts the tool may not run are `LOOK` lines; the three facts it settled
  (0.5's session file by the bridge's marker, `authorized_keys` by `sshd -T`, the cache folder names of 5.10).
- 2026-12-03, settled by the session under D-183 and D-186 (`limen-rebuild-68`): the seat check lines that gate 5.5's
  placement adds to `## Deployment` → After stage 5 (`adrian-rebuild/evidence/gate-5.5-placement.md` →
  `## Seat steps (After stage 5)`, 21 lines in 14 steps) join the tool in the same commit, so the blocks stay the whole
  of the stage's seat checks (D-160 (3)): each AUTO line a check of the block that holds its step, each LOOK line a
  `LOOK` line, each tested as `## Change` item 2 says; a line that needs a command off `READ_ONLY` or a change on the
  seat is a `LOOK` line.
- 2026-12-03, review round 1 (`FAIL`, `review.md`), the fixes, settled by the session under D-183 and D-186: F1 every
  file of a folder the agents' account can write (`<project>/.limen/**`, the agents' home, the job folders) is read
  only as a regular file opened with `O_NOFOLLOW` after an `lstat`, as `src/job/record.ts` reads `record.json`, and a
  link or another file type is a `FAIL` that names the path and its type, never its content; no line prints a file's
  content beyond the value the check compares, and a JSON parse failure names the file, not the parser's excerpt; a
  test links such a file to a root-only fixture file and asserts its content appears in no line. F2 a check that
  expects a command to fail accepts only that command's own failure: the exact exit code or stderr text the command
  gives for the refusal it checks (for example `test -w` exit 1 with a control `test -r` exit 0 as the same account
  in the same check, `git symbolic-ref -q HEAD` exit 1, `curl`'s own connect-failure codes, `resolvectl`'s own refusal),
  and any other exit, 125–127 and the runner's own errors among them, is a `FAIL` naming it; the fake system's
  default answer stays 127, and a test per such check asserts that 127 gives `FAIL`. F3 `processes()` reads a
  process's environment only after its owner, read from `/proc/<pid>/status`, is the agents' account or the process is
  in a job's scope. F4 every output line escapes control characters with the tag's own `printable` of
  `seat/tool-outcome.ts` (by import, T-25 (1)). F5 Claude Code's `--version` runs as the agents' account, still under
  `env -i` with no home it can write. F6 the bridge contract runs as the agents' account, as `facts.md` says. F7
  `deploy`'s usage and comment say "right after 0.2". F8 5.4's `CLAUDE.md` check fails on a missing copy or a copy
  without `CLAUDE.md`, as 5.8's does. F9 5.22 item 4's `last-read` is checked, or named in `outcome.md` with its
  reason. F10 the comment cites the constant's line. F11 the per-block `READ_ONLY` test records each command before
  `run()` refuses it, so it fails when a check reaches for a command off the list, or it goes. Each fix with a case that
  fails before it (T-29).
- 2026-12-03, review round 2 (`PASS` with three notes, `review.md`), the last round of fixes, settled by the session
  under D-183 and D-186: F12 before a read under a path the agents' account can write (`<project>/.limen/**`, the agents'
  home), the reader checks that the real path of the file's folder equals its path as written, and a folder that is a
  link or leads through one is a `FAIL` naming the path, never read; F13 the bridge contract's root form leaves
  `READ_ONLY`; F14 the two `test -r` lines name the exit code and stderr they got. Each with a case that fails before it.
