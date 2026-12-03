<!-- PL: Wynik narzędzia kontroli seata etapu 5 (`tools/seat-check.mjs`, D-160 (3)): dziesięć bloków, każdy jednym
poleceniem roota, linie PASS/FAIL/LOOK i podsumowanie, tylko polecenia z listy READ_ONLY, dane z tego, co seat zapisał;
test na atrapie systemu (263 testy, w tym jedna awaria na każdą kontrolę automatyczną). Druga runda dodała 21 linii
kontroli z rozmieszczenia bramki 5.5 (14 kroków; linia 5.0 z R-119 w bloku reboot, po pierwszym dziennym prune),
runda poprawek po recenzji 1 poprawki F1–F11, a runda poprawek po recenzji 2 poprawki F12–F14 (folder za dowiązaniem
nie jest czytany ani listowany, kontrakt bridge'a tylko jako konto agentów, kod wyjścia `test -r`), każdą z
przypadkiem, który padał przed nią. Opisuje odstępstwa od ticketu i bloki do przepisania `## Deployment` → After
stage 5. Stan: szkic implementera po drugiej rundzie poprawek. -->

# Outcome: the seat checks of stage 5 as one script per block

## Done

1. `adrian-rebuild/tools/seat-check.mjs` (new, Node ESM, no dependency): `node
   /opt/limen/adrian-rebuild/tools/seat-check.mjs <block> [--scratch <checkout>]`, as root. Ten blocks (`before`,
   `deploy`, `owner`, `engine`, `account`, `coordinator`, `egress`, `github`, `publish`, `reboot`); one line per check,
   `PASS <step> <what>`, `FAIL <step> <what>: <found>` or `LOOK <step> <what>`, then `seat-check <block> at <HEAD of
   /opt/limen>: <n> pass, <n> fail, <n> look`. Exit 0 with no FAIL, 1 with one, 2 for a usage error (the usage names
   the ten blocks, each with when it runs and its steps), 4 when it cannot run (not root; `/opt/limen` no checkout).
   - Read-only: every command goes through one guard against `READ_ONLY`, one exported list; a command off it does not
     run and its check FAILs naming it. A command as another account goes through one function, `runuser -u <account>
     -- env -i HOME=… USER=… LOGNAME=… PATH=<SWEEP_PATH> XDG_RUNTIME_DIR=/run/user/<uid>
     DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/<uid>/bus LC_ALL=C [the profile's seven proxy names once
     `/etc/limen-egress/rules.nft` exists] <command>`, so `systemctl --user` and Limen's read commands reach the
     account's user manager; Claude Code's `--version` runs through the same wrapper with its own three names only
     (Done 4, F5). No token or key is read, only its mode, owner and presence; no environment value is printed
     (`DISABLE_UPDATES` is compared, not printed).
   - z. 1: every check runs inside one wrapper, so a command that cannot run, an unreadable file or a missing fact is a
     FAIL with its reason, never a PASS; a LOOK line built from seat data (`lookWith`) is a FAIL when the data cannot
     be read. A seat with no project fails every check that needs one. A journal reading with no line is a FAIL.
   - Inputs from the seat (fact 3): the projects from root's owner entries (from `owner` on) or from every home's
     registry (`before`, `deploy`); the agents' account as the one owner of every checkout; the owner channel's and
     the proxy's accounts as `User=` of their installed units (`unitUser`); a project's id by `copyLayout`; the time
     of the deployment by the earliest `deployed-` tag of HEAD; the scratch project only by `--scratch`, which must name
     an entered project.
   - Paths, names, modes and texts by import from the tag's modules (`seat/deploy.ts` `VERIFICATIONS`,
     `seat/egress.ts` (`EGRESS_HOSTS` among them), `seat/units.ts` (`OWNER_STATE_FOLDER`, `ALERTS_SERVICE` among them),
     `seat/registries.ts`, `src/config.ts` `proxyValues`, `src/integrations/github-settings.ts`, `src/job/record.ts`
     (`unregisteredArchive`), `src/lock.ts` `ownerGone`, `src/platform/engine-install.ts`,
     `src/platform/job-agent-folder.ts`, `src/platform/linux.ts`, `src/platform/systemd-units.ts`,
     `src/project/coverage-rule.ts`, `src/project/published-copy.ts`, `src/runtime/coordinator-registration.ts`,
     `src/runtime/coordinator-session.ts`, `src/runtime/foreign-work.ts` (`engineOf`), `src/runtime/launcher.ts`,
     `src/runtime/mistake-guard.ts` for the `crontab -e` refusal and the 120 s timeout); every other literal names its
     source `path:line` in a comment.
2. `adrian-rebuild/tools/test-seat-check.mjs` (new): a fake system (files with mode, owner, link or content, a text
   may follow a fake clock; accounts by `getent passwd`; commands keyed by account, folder and argv with exit code,
   output and time taken), never this machine's. For each block a seat where every check passes; 183 table cases (202
   since the fix round, Done 4), each
   a seat that differs only in what one check reads, with its FAIL line: all 160 checks of the passing seats (for a
   per-project check, its line for the first project) and the LOOK line of 5.10 built from seat data fail in at least
   one, 22 in a second way too, and 9 cases also name the checks that read what the first one found (a missing
   scratch entry, a missing claim, a Claude Code process gone, …); usage (4), not root, no checkout, the summary line;
   `READ_ONLY` (a check whose command is taken off the list fails and the command does not run; every command every
   block asks for, refused ones included since F11, is on the list; `runuser` counts as the command it runs; no entry
   holds a verb that changes the seat);
   the agents' environment with and without the egress rule; a registration whose process ended; the GitHub module
   not connected; each LOOK line of gate 5.5's placement in its block (7); the two boundaries of 5.16's new findings
   (an address in `64:ff9b::/96`, an IPv4 address the proxy could not reach).
3. The seat check lines of `evidence/gate-5.5-placement.md` → `## Seat steps (After stage 5)` (21 lines in 14 steps;
   `ticket.md` → `## Decisions`, entry 3), each AUTO line a check of its block, each LOOK line a `LOOK` line:
   - 5.0, R-119 (in `reboot`, Deviation 10): each project's `.limen/daily-sweep` holds a time after the deployment
     (its daily steps all succeeded since); each line `archived <folder> to <to> (job <id>): …; Git cannot read it: …`
     of the sweep's journal names a folder that stands in that project's `.limen/archive/unregistered/` (none may
     exist). `limen seat sweep --status` naming no failed `limen-sweep.service` is 5.11's check of the same block.
   - 5.1, R-055's systemd side (`owner`): `systemd-analyze verify` was there already; each project's clone
     `/var/lib/limen-owner-channel/<project>.git` is a folder of the owner channel's account; this boot's journal of
     `limen-owner-channel.service` names no `EROFS` or `EACCES`; `getfacl -p` of each project's `.limen/jobs` and
     `.limen/archive` holds `default:user:<owner channel account>:r-x` (a missing folder is a FAIL naming the install
     again).
   - 5.3, R-049 Open point 6 (`engine`): the executable the job agent folder names prints the installed package's
     version with `--version`, run since the fix round as the agents' account, `runuser -u <agents> -- env -i
     HOME=/nonexistent PATH=<SWEEP_PATH> DISABLE_UPDATES=1 <file> --version` (Deviation 11, Open point 7, F5). The
     line's second half is held by existing checks (Deviation 18).
   - 5.6, R-128 (`account`): `systemctl --user cat limen-sweep.service`, drop-ins included, sets PATH only to the line
     this release renders; LOOK: a spawn with `--extension` naming a folder in the agents' home exits 2 with
     `BAD_EXTENSION`.
   - 5.8 (`coordinator`): R-048, the newest ended job ended `done`, and its log names no `EACCES`, `EPERM` or `EROFS`
     with `/opt/limen-engine/pi-agent`; R-054 Open point 5, a LOOK line with the action, then a project's `main` holds a
     root `.mcp.json` whose server writes `/tmp/limen-seat-check-mcp-server`, and that file does not exist.
   - 5.10, R-050 (`coordinator`): a LOOK line with the seconds from each coordinator's registration to its first
     context message, and from the newest job's start to its first turn (Deviation 19).
   - 5.12, R-132 (`coordinator`): `journalctl -u limen-alerts.service --since @<end of the newest ended job>` names no
     `EACCES` and no `status=4/`.
   - 5.14, R-053 (`coordinator`): LOOK, the steered worker's next message and a `Limen notice:`.
   - 5.15, R-055 Open point 5 (`publish`): a LOOK line with the action; the scratch checkout's `.git/config` sets
     `uploadpack.packObjectsHook` to write `/var/lib/limen-owner-channel/limen-seat-check-pack-hook`; the scratch
     copy's tree was published after that file changed; the marker does not exist (Deviation 15).
   - 5.16 (`egress`): R-056 Open point 3, root's `nft` is `/usr/sbin/nft`; Open point 1, the proxy answers 200 to a
     `CONNECT` for each host of this release's `EGRESS_HOSTS` (Deviation 17); Open point 2, this boot's proxy journal
     names no `no connection to <IPv6 address>`; Open point 6, `resolvectl query ipv4only.arpa` as root names no IPv6
     address outside `64:ff9b::/96`; Open points 4 and 5 (the step's own two checks), the resolvectl check's FAIL and
     the listeners' LOOK line now say a finding goes to `audit.md` with its fix ticket.
   - 5.17, R-058 (`github`, connected only): LOOK, a real comment in a private and a public repository.
   - 5.18, R-059 Open point 6 (`egress`): the usage service's journal names no `ANSWER_INVALID`; the `--status` half
     is the block's check of both timers.
   - 5.19 (`coordinator`): R-060 Open point 3, every Claude Code process of a job's or a coordinator's scope has a
     command line `engineOf` takes for `claude` (Deviation 14); Open point 8, every user timer but Limen's two has a
     unit file the agents' account owns (Deviation 13).
   - 5.22, R-122 Open point 1 (`github`): `gh auth status` exits 0 as the agents' account; `Actions: read` was there.
   - `READ_ONLY` gained, each read-only: `systemctl --user cat`, `systemctl --user show -p FragmentPath --value`,
     `systemctl --user list-units --type=timer …` (`src/platform/linux.ts:84`), `journalctl -u <unit> --since @<s>`,
     `journalctl _SYSTEMD_USER_UNIT=<service> _UID=<uid>` (Deviation 12), `git show refs/heads/main:.mcp.json`,
     `gh auth status`, `resolvectl query ipv4only.arpa`, and Claude Code's `--version` under `env -i` (since the fix
     round only behind `runuser`, F5).
   - The usage's lines of `account` and `reboot` name their new preconditions; `escaped` moved above `READ_ONLY`, which
     uses it; the 5.9 check and the new 5.19 one share `runsClaudeCode`; the egress and owner journals are read once
     each (`bootJournal`).
4. Review round 1's fixes (`review.md` → Round 1; `ticket.md` → `## Decisions`, entry 4), each with its own failing
   case (`## Fails before`, the fix round):
   - F1: one reader, `text()`, takes every file only as a regular file with one name: an `lstat` first, then the
     system's `openSync` with `O_RDONLY | O_NOFOLLOW | O_NONBLOCK` and the open file's `fstat` (`guardedRead`), as
     `src/job/record.ts:530-531` reads `record.json` (`GUARDED_FLAGS` at `:605`, the refusals at `:708-729`). A link, a folder, another kind of file or a file with a second
     name is a FAIL `<path> is a symbolic link|a folder|neither a file nor a folder|a file with N names, not a regular
     file with one name`, and nothing is read. A record that is a link FAILs every job check, naming it, instead of
     dropping the job; a Claude Code session that is a link FAILs where it is read. A JSON file that does not parse is
     `<path> does not read as JSON`, without the parser's excerpt. 5.0's daily stamp prints the time it compares,
     normalised, or `<path> holds no time`, never the file's text. The files of a project's published copy
     (`CLAUDE.md`, `AGENTS.md`) go through `copyText`: a link is followed only while its real path stays in the copy;
     one that leads out FAILs with `<path> leads out of the copy to <real path>` (Deviation 20).
   - F2: 0.2's `git symbolic-ref -q HEAD` passes only on git's exit 1 and names any other exit; 5.23's two checks
     (renamed "the agents' account reads … and cannot write it") run `test -r` first as the same account, which must
     exit 0, then pass only on `test -w`'s exit 1 with an empty stderr; 5.16's direct `curl --noproxy '*'` passes only
     on curl's own codes 6 (could not resolve) and 7 (could not connect), still within 10 s; 5.16's `resolvectl query`
     passes only on exit 1 with resolvectl's own `api.github.com: resolve call failed: ` on stderr; 5.22's `git grep`
     passes only on exit 1 with an empty stderr. Any other exit, 125–127 and runuser's own exit 1 with its stderr
     among them, is a FAIL `… exited <code>: <last stderr line>` (Deviation 22).
   - F3: `processes()` reads a process's owner from `/proc/<pid>/status` (the effective uid of its `Uid:` line) and
     its environment only when that owner is the agents' account or the process is in a job's scope; the start
     shell's environment (5.4, 5.16, 5.20) is read only when the registration's pid is a process of the agents'
     account, else a FAIL `pid <n> is uid <u>'s, not the agents' account's` (Deviation 21). 5.20 names a scoped process
     whose environment it did not read.
   - F4: every line on stdout and stderr goes through `printable(…, "escape")` of `seat/tool-outcome.ts`, by import.
   - F5: Claude Code's `--version` runs as the agents' account, `runuser -u <agents> -- env -i HOME=/nonexistent
     PATH=<SWEEP_PATH> DISABLE_UPDATES=1 <file> --version`; its `READ_ONLY` entry has that whole form, and an entry
     that starts with `runuser` matches only word for word, so neither a root run nor the login environment passes
     `allowed()`. The check is "… prints its version as the agents' account".
   - F6: 0.5's bridge contract runs as the agents' account (`asAgents`), as `facts.md` 0.5 says.
   - F7: `deploy`'s usage line and comment say "right after 0.2" and no longer name the hand-run.
   - F8: 5.4's `CLAUDE.md` check FAILs with `<project> has no CLAUDE.md in its copy` when the copy or the file is
     missing, as 5.8's does.
   - F9: a new 5.22 check: for each project with a failed check record, `.limen/checks/last-read`
     (`checksStatePath` of `src/project/check-records.ts`, by import) is version 1 and names the copy's published
     commit, `settled` true and `failures` null, the state after the passing commit (`src/runtime/checks-step.ts:120`).
   - F10: DAILY_STAMP cites `src/runtime/sweeping.ts:74`; the new test found LISTED_HOST's `seat/egress.ts:42` off too
     (now `:44`), and ROOT_NODE's `seat/units.ts:33` is `:31` (Deviation 23).
   - F11: `run()` calls the system's `asked(argv)` before it checks the list (a no-op on the seat, a record in the
     fake), so the per-block `READ_ONLY` test sees a command `run()` refused, and a second test shows it does.
5. Review round 2's fixes (`review.md` → Round 2; `ticket.md` → `## Decisions`, entry 5), each with its own failing
   case (`## Fails before`, fix round 2); 8 new tests, 263 in all:
   - F12: `text()`, after its `lstat` and before its kind check and the read, takes the real path of the file's
     folder and refuses the file unless it equals the folder as written (`asWritten`): a FAIL `<path> is not read:
     <folder> leads through a symbolic link to <real path>`, and nothing is read. `entriesOf`, the one lister of the
     agents' folders, does the same for the folder it lists, `<folder> is not listed: <folder> leads through …`,
     where before a link there gave no entry at all (Deviation 25). The real system's reader (`guardedRead`) also
     compares, after its open, the kernel's name of the open file (`/proc/self/fd/<n>`) with the path as written, so
     a folder replaced by a link between `text()`'s look and the open is refused before a byte is read. The fake
     system records each listing (`listed`), as it records each read.
   - F13: `READ_ONLY`'s entry of the bridge contract starts with `AS_ACCOUNT`, the words `runuser -u <account> -- env
     -i <environment>`, and `allowed()` takes such an entry only behind runWith()'s wrapper, with the rest of its
     words; the root form `node …/seat/bridge-contract.ts <file> <file>` is no longer allowed (Deviation 26).
   - F14: one helper, `readFailure`, gives `test -r exited <code>[: <last stderr line>]` for the two checks that ask
     a read alone (5.4's route file as the agents' account, 5.4's registration as `limen-github`) and for the control
     read of `readOnlyForAgents`, which named its exit already.

## Proof

| Command | Exit | Result |
|---|---|---|
| `node --test adrian-rebuild/tools/test-seat-check.mjs` (AC-1), fix round 2 | 0 | tests 263, pass 263, fail 0 (fix round: 255 of 255; second round: 218 of 218) |
| `npx biome check --error-on-warnings adrian-rebuild/tools/` (AC-2), fix round 2 | 0 | "Checked 36 files in 382ms. No fixes applied." |
| `node adrian-rebuild/tools/check.mjs` (AC-3), fix round 2 | 0 | "… PL summaries: 526 files; ticket folders: 111; changes: 111 entries; 0 errors" |
| `node adrian-rebuild/tools/seat-check.mjs` (AC-4), first round | 2 | stderr `seat-check: no block`, the usage line and one line per block, all ten named; stdout empty |
| `node adrian-rebuild/tools/seat-check.mjs owner` as uid 1000 (AC-5), first round | 4 | one stderr line: `seat-check: node /opt/limen/adrian-rebuild/tools/seat-check.mjs runs as root: it reads root's files and runs its checks as the seat's accounts` |

The second round and both fix rounds ran only the first three commands (the main session's instruction under D-161
(a)); AC-4 and AC-5 are the tests "a missing block is a usage error that names the ten blocks" and "a run as another
account than root exits 4 with one line that says it runs as root", which pass. The full gate was not run (D-161 (a)).
In the fix round, Biome first reported 8 errors in the two files (import order, format, control characters in a test
regex, `fakeSystem` over 70 lines); `npx biome check --write` on the two files fixed the first two, and the other two
were fixed by hand (the regex is `\p{Cc}` with a look-ahead; the tree's path resolution moved to `treePaths`). In fix
round 2, Biome first reported 1 error, the format of one table row of the F14 tests; `npx biome check --write` on the
two files fixed it.

Fix round 2's mutation check (copies of the two files in the session's temporary folder, with links to `seat/`,
`src/` and `package.json`, so the module's imports resolve): 5 mutants, one per mechanism. Without `asWritten` in
`text()`, the three F12 tests of the fake's reads fail and no other; without it in `entriesOf`, only the F12 listing
test; without `guardedRead`'s comparison, only the F12 test of the real reader; with `readFailure` back to "test -r
exits 1", only the two F14 tests. The fifth, the direct match without its `entry[0] !== AS_ACCOUNT` guard, is
equivalent: the marker's words never equal a command's first word, so the guard only states the rule in code (F13's
test fails on the entry's old root form, `## Fails before`).

First round's mutation check (copies of the module in the session's temporary folder, the test file run against
each): 26 mutants of single checks and of the account environment; 16 killed at once; of the 10 that survived, 8 named
a missing case, which the test now has, and each is killed now (a registration whose process ended; no key line at
all; a non-commit file in `.limen/checks/`; an alert given twice; a wake given twice; a folder above the engine
writable by others; a link in the engine that leads out of it; an entry with one half); 2 are equivalent (an explicit
boot-id test that `ownerGone` repeats; a missing-wake branch whose check fails anyway). The fake had ignored the
account environment, so two tests now assert it (home, user bus, declared PATH; the proxy names only with the egress
rule), and its three mutants are killed. The second round ran no mutants; each new check has its own failing case
and passes on every passing seat, and the two 5.16 findings have a boundary test each.

## Fails before

- First round: `node --test adrian-rebuild/tools/test-seat-check.mjs`, its first version (usage, not root, the
  `READ_ONLY` guard), written before the module: exit 1, `tests 1`, `pass 0`, `fail 1`, `code: 'ERR_MODULE_NOT_FOUND'`
  for `adrian-rebuild/tools/seat-check.mjs`. At `41dce7e` neither file exists.
- Second round, the cases of gate 5.5's lines written first, with the fixture data their checks read, against the
  first round's module: `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 1, `tests 217`, `pass 174`,
  `fail 43`. The 43 are exactly the new ones: the 32 cases of the placement's lines and 4 earlier cases whose FAIL list
  gained a new check (case 40, the package's version; case 79, no Claude Code process; case 112, `api.github.com`
  refused; case 135, the scratch entry gone), each failing because the check is not there yet, as
  ```
  ✖ owner: 5.1 alpha: the owner channel's run made its clone fails when the seat differs in what it reads (case 155)
    AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
    0 !== 1
  ✖ coordinator: 5.9 a running job's claude is the Claude Code its agent folder names fails when … (case 79)
    AssertionError [ERR_ASSERTION]: FAIL lines:
    FAIL 5.9 a running job's claude is the Claude Code its agent folder names: no process of a job's scope runs Claude Code; run this block while a job runs
    1 !== 2
  ```
  and the 6 LOOK-line tests with `no line starts LOOK 5.15 in the scratch project, as the agents' account: git config
  uploadpack.packObjectsHook "touch /var/lib/limen-owner-channel/limen-seat-check-pack-hook"` and the like, and the
  `64:ff9b::/96` boundary (no `PASS 5.16 ipv4only.arpa …` line). The 174 that passed are the first round's 177 but
  the 4 whose FAIL list grew, on the new fixture, and the LOOK test of 5.16's listeners, whose line already started
  so. After the module: 217 of 217.
- Two later changes came after their module change: the IPv4 boundary test of 5.16 (a boundary of a check already
  in place; it passes), and Claude Code's `--version` run under `env -i` (with the fixture still answering the bare
  command, `tests 218`, `fail 14`: every `engine` case and its passing seat, each FAIL naming the command with no
  answer; then the fixture's three answers moved to the new form: 218 of 218).
- Fix round (review round 1, F1–F11): every new case and the fixture changes written first, then run against the
  second round's module: `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 1, `tests 255`, `pass 147`,
  `fail 108`. By fix:
  - F1, 8 tests: the three kinds of `.limen/daily-sweep` (`FAIL 5.0 alpha: …: they last succeeded at
    tok-9b1d-root-only, before the deployment …` for the link to the fixture's root-only owner token, `EISDIR:
    /srv/alpha/.limen/daily-sweep` for the folder, no FAIL for the file with two names); "no line holds the content"
    (the token in the 5.0 line); the JSON test (`… does not read as JSON: Unexpected token 'P', "PRIVATE7c3"... is not
    valid JSON`); the copy link out (`FAIL 5.4 alpha: …: its limen-context lacks "tok-9b1d-root-only"`); the real
    reader (`Missing expected exception`: `readFileSync` followed the link); the copy link inside the copy failed only
    through F6's three 0.5 lines (it guards the new copy reader, which the old one already met).
  - F2, 11 table cases (184–193, 196), each `0 !== 1` on the exit code: the old module passed `symbolic-ref`, `test -w`,
    `test -r`, `curl --noproxy`, `resolvectl` and `git grep` on exit 127 or on runuser's own exit 1. Cases 194 (the
    proxy's 403 check) and 195 (`git grep` on 127) passed before: those checks already failed there; they stay as the
    127 tests F2 asks for. Cases 30 and 31 failed by the renamed 5.23 checks.
  - F3, 2 tests: `root's init's environment was read` (`/proc/1/environ`), in `account` and through a registration
    that names pid 1.
  - F4, 2 tests: a raw ESC and CR in the 0.2 line, and in the stderr of a run that cannot start.
  - F5, 2 tests and all 17 `engine` tests: the run was `env -i HOME=/nonexistent …` as root (the test's expected
    `runuser -u agents --` missing), and `allowed()` took the root form; the fixture's answer is now the agents'
    account's, so every `engine` case got `FAIL 5.3 … exited 127: fake: no answer for root@- env -i …`.
  - F6, 1 test and all 54 `coordinator` tests: `FAIL 0.5 … bridge-contract exited 127: fake: no answer for root@- …`
    three times. Among them case 197 (F8) showed only those three lines, with no 5.4 line: the old 5.4 check passed
    on a copy without `CLAUDE.md`; case 198 likewise for a missing copy.
  - F7, 1 test: the usage line was `  deploy      after 0.2 and the hand-run of seat/egress.ts rules: 0.2, 5.0`.
  - F9, 5 cases (129, 199–202): `0 !== 1`, or 4 FAIL lines where 5 were expected; the check was not there.
  - F10, 1 test: `LISTED_HOST cites seat/egress.ts:42`, `DAILY_STAMP cites src/runtime/sweeping.ts:77`.
  - F11, 2 tests: the per-block test (`before asked for no command`: `run()` never told the system) and the new
    "recorded before run() refuses it" (`[] !== [[git, -C, /opt/limen, status, --porcelain]]`).
  After the module change: 254 of 255, the one failure case 134, where a changed published commit also fails the new
  last-read check, which reads it; its expected list names both (T-29: "or with it only the checks that read what it
  found, each named"). Then 255 of 255.
- Fix round 2 (review round 2, F12–F14): the 8 new tests and the fake's record of listings written first, then run
  against the fix round's module: `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 1, `tests 263`,
  `pass 255`, `fail 8`; the 255 earlier tests passed. By fix:
  - F12, a job's folder moved to a folder of root's (`/root/vault`, mode 0700) with a link of the agents' account in
    its place, `coordinator`: `AssertionError [ERR_ASSERTION]: no FAIL line`, every check read the job through the
    link and passed; with the vault's `log` holding a line that names the engine's agent folder, `EACCES` and the
    fake token, that line was printed whole: `FAIL 5.8 the newest ended job's log names no failed write in
    /opt/limen-engine/pi-agent: /opt/limen-engine/pi-agent/auth.json: EACCES tok-9b1d-root-only`.
  - F12, the agents' `~/.config` moved there, a link two folders above the unit files' own folder, `egress`: `+ []` against the
    two expected FAIL lines (`… /home/agents/.config/systemd/user/limen-sweep.service is not read:
    /home/agents/.config/systemd/user leads through a symbolic link to /root/vault/systemd/user` and the same for
    `limen-usage.timer`): both units were read through the link and passed.
  - F12, beta's `.limen/checks` moved there, `github`: `AssertionError [ERR_ASSERTION]: FAIL 5.22 a project's
    .limen/checks/ holds the record of a failed published commit: no project's .limen/checks/ holds the record of a
    failed commit`: the link gave no entry, and the line did not name it.
  - F12, the real reader on a temporary folder of this machine, `<tmp>/linked` a link to `<tmp>/real`: `Missing
    expected exception`, `readFile(<tmp>/linked/file)` read it.
  - F13: `true !== false`, `allowed()` took `node /opt/limen/seat/bridge-contract.ts <file> <file>` as root.
  - F14, 2 tests: `+ "FAIL 5.4 the agents' account reads /etc/limen/coordinator-route.json: test -r exits 1"` against
    `- "… test -r exited 127: fake: no answer for agents@- test -r /etc/limen/coordinator-route.json"`, and the same
    for `5.4 alpha: limen-github reads .limen/coordinator.json`.
  After the module change: 263 of 263 on the first run.

## Deviations from the ticket

1. `before` runs after 0.2, not before it: by the ticket's fact 4 the tool reaches `/opt/limen/adrian-rebuild/tools/`
   only with the tag, and 5.1's precondition needs a0.5.0's `limen migrate --dry-run` (R-137's `differs from …`).
   It runs right after 0.2, before 5.1's last push; its 0.1 part is a LOOK line, since the snapshot's folder is
   recorded nowhere and the ticket allows no flag but `--scratch`.
2. Parts moved to the block whose point in the window their needs allow (facts.md → Order constraints): 5.3 items 6–7
   (Max login and `CLAUDE.md`; the test hook in `~/.claude/settings.json`) from `engine` to `coordinator`, since they
   need a job turn and a coordinator turn; 5.23 part 2 from `owner` to `coordinator`, as a LOOK, since it needs a job
   branch, and a land is a change command the tool never runs; 5.23 part 3 from `coordinator` to `publish`, since it
   follows 5.24's `land-owner`.
3. The ticket names "5.18 part 1" and "part 2" without defining them: part 1 (`coordinator`) is facts.md items 1 and 5
   (status line, `prices.json`, `limen stats` cost), part 2 (`egress`) items 2–4 (both timers, `usage.json`, the
   answer's field names), since the usage poll reaches its endpoint only through the proxy after 5.16.
4. `coordinator` runs while a job runs: 5.9's Claude Code process and 5.20's job environment are live-process checks.
5. `deploy` runs both of deploy's verifications itself (`VERIFICATIONS`, as root in `/opt/limen`), so the hand-run of
   `seat/egress.ts rules` before it is no longer needed for the check (Open point 1).
6. 5.4 item 9 asks access(2) with `runuser -u limen-github -- test -r …/coordinator.json` instead of `cat`, which
   would print the file; where the account does not exist, a LOOK line instead of the checks.
7. AUTO parts of facts.md that are not checks, each with its reason:
   - the output of Adrian's own commands, which the tool cannot read afterwards: 0.2's `deployed …` lines (a LOOK
     line, with HEAD in the summary line to compare with the gate's SHA), 5.1's install lines, 5.3's install lines,
     5.16's install lines, 5.17's setup; their effects are checks;
   - commands the tool may not run: 5.0's refusals of `coordinator.ts start` and of a spawn (replaced, as facts.md
     proposes, by "no coordinator runs" and "no job runs or starts"); 5.4 item 3, the second start (LOOK, as the
     ticket says); 5.4 item 8, `limen github resolve`, a change command (LOOK); 5.10's `JITI_DEBUG` run, a model call
     (LOOK); 5.18 item 4, a request with the account's token (LOOK);
   - commands only Adrian's machine can run: 5.1 item 10's `ssh` calls, 5.15's `hold`, 5.24's `land-owner` and its
     refusals (LOOK lines);
   - facts not established: the per-query log of 5.8 and 5.9 (1, 2: replaced by the job's Claude Code session file and
     the record's `versions`), a push refused with the new token (5: LOOK), the poll pass's success line (10: the
     service's last `Result=success` plus a LOOK), the `limen stats` cost row (8: LOOK, with `prices.json` a check);
   - 5.18 item 3's journal run count: the installed `limen-usage.timer` compared whole with the tag's render
     (`OnUnitActiveSec=2min`) decides the interval;
   - 5.19's `crontab -l` unchanged: the tool keeps no earlier reading; its aids (R-060 Open points 3, 8) were left out
     in the first round and are checks since the second (Deviations 13, 14);
   - 5.15 part 2's `blocked.runs ≥ 2`: a passing state after `replay` has no `blocked`; the alerts' reported
     `…/main/<sha>/<since>/blocked` key, rung only from `runs ≥ 2` (`seat/alerts.ts:90`), is the lasting trace.
8. Facts not established that the tool settles otherwise: 0.5's Claude Code file (3) is found by the bridge's marker
   `claude-bridge-session` in the Pi session, whose `data.sessionId` names `<id>.jsonl` below `~/.claude/projects/`
   (bridge 5.0.3 `src/session-persistence.ts:20,301`, from `input/vendor/`); the owner account's `authorized_keys` (4)
   by `sshd -T -C user=<owner>,host=localhost,addr=127.0.0.1` and its `authorizedkeysfile`; 5.10's cache names (6)
   are taken as jiti's `jiti` and Node's default `node-compile-cache` in the temporary folder.
9. Checks beyond facts.md, each cheap and read-only: the entries folder holds both halves of each project and nothing
   else; the agents' account reads the route file; both agent folders name one Claude Code file of the engine; the
   egress unit files and the agents' sweep and usage services equal the tag's render; each coordinator was started
   from a shell with the proxy names (5.16's order); 5.11 requires `limen-egress-rules.service` active.

The second round, gate 5.5's lines (`ticket.md` → `## Decisions`, entry 3):

10. 5.0's line (R-119) is in `reboot`, not `deploy`. It holds "after the first daily prune since the deployment",
    which comes up to 24 hours after 0.2 (`src/runtime/sweeping.ts:81`, `DAILY_MS`), while `deploy` runs right after
    0.2, and a later run of `deploy` fails its own 5.0 checks (no coordinator runs, no job runs) once coordinators
    run. `reboot` is the last block of the window and may run again; until the prune has run, its check FAILs naming
    the deployment's time and saying to run the block after it. This is entry 2's rule, a part moves to the block
    whose state it needs.
11. "A command off `READ_ONLY`" (entry 3) is read as a command that the list's rule keeps off: one that starts,
    stops, writes, makes a model call or reads a token. A read-only command a line needs joined the list (Done 3),
    since the ticket's Change has every command the checks run on that one list. LOOK lines for that reason: 5.6's
    spawn (a change command that starts a job if the refusal breaks), 5.17's R-058 line (a real comment Adrian makes,
    and the claim's id, which the seat does not hand the tool), and the actions of 5.8 and 5.15, each a LOOK line
    before its checks. 5.10 is a LOOK line by its own words ("is noted", "a few seconds … more is a finding"), with
    the seconds computed; 5.14 is model behaviour. Claude Code's `--version` runs with no home, the declared PATH and
    updates off, so it has no folder of its own to write into (Open point 7), and since the fix round as the agents'
    account (F5).
12. The journals of the agents' user services (5.0's sweep, 5.18's usage poll) are read by root with `journalctl
    _SYSTEMD_USER_UNIT=<service> _UID=<uid>`, not by the account with `journalctl --user -u`: the account reads only
    the journal files journald splits off for it, and where there are none it gets no line and exit 0, which would
    pass a check of what the journal lacks (z. 1). The same z. 1 makes every journal reading with no line a FAIL.
13. 5.19's R-060 Open point 8 line says `list-timers --all` lists no timer but Limen's two, while 5.19 has Adrian make
    a user timer that the same block's check requires to stay active. The check applies the line's own test of a
    finding instead: every timer but Limen's two has a unit file, after its links, that the agents' account owns
    (a transient one, or one in its home), which is what the fix R-060 Open point 8 names would list.
14. 5.19's R-060 Open point 3 line names the coordinator's Claude Code. The bridge starts Claude Code for each Pi
    prompt and closes it when the query ends (`evidence/engine-sources/bridge-5.0.3.md:24`), so a coordinator between
    turns has none; the check takes every Claude Code process of a job's or a coordinator's scope, the running job's
    among them, which runs the one executable both agent folders name (`engine`'s 5.20 check).
15. 5.15's marker (R-055 Open point 5) lies in the owner channel's state folder: the service has `PrivateTmp=yes` and
    `ProtectSystem=strict` (`seat/units.ts:162-172`), so a hook that ran and wrote to `/tmp` would leave no file
    outside it. A third check, that the scratch copy was published after `.git/config` changed, keeps the marker
    check from passing with no fetch tried: `upload-pack` runs the pack step only when a fetch takes new objects.
16. 5.8's R-054 line reads `.mcp.json` from each entered project's `main` (`git show`), since a job's worktree holds
    `main`'s; the coordinator block has no `--scratch`, so the scratch project counts by its owner entry. It must then
    be entered (the install run again) with its coordinator before `coordinator` runs, earlier than 5.15 needed it,
    and the block's per-project checks cover it too.
17. 5.16's R-056 Open point 1 line: the host a commit added is recorded nowhere on the seat, so the check is that the
    proxy tunnels to every host of the deployed `EGRESS_HOSTS`, the added one among them; a running proxy that
    predates the deployment refuses it.
18. 5.3's line, second half (the Max login and `CLAUDE.md` for a job and the coordinator): held by checks there
    already, 5.8's new "the newest ended job ended done", 5.4's "its newest coordinator session holds an answer",
    5.8's `CLAUDE.md` and 5.4's context message, and `engine`'s two `settingSources` checks. The first round's Blocks
    named a LOOK of the Max login that the module never had; corrected below.
19. 5.10's line: "the coordinator's first prompt" is its first context message after the start tool's registration
    (`startedAt`), which Pi sends at session start, once the hooks are transpiled; "the job's first turn" is the first
    message entry of the newest job's session after its record's `startedAt`.

The fix round, review round 1's F1–F11 (`ticket.md` → `## Decisions`, entry 4):

20. F1 names the folders the agents' account can write; the module takes every file through the one guarded reader,
    root's and the owner channel's files included, so no path can slip past it (z. 14). Limen's installs write those
    files as regular files; one that is a link FAILs naming it (a false FAIL is a `Tools:` fix, the Risk). The one
    exception is a project's published copy: `main` may hold `CLAUDE.md` as a link to `AGENTS.md`, so `copyText`
    follows a link there, but only while its real path stays in the copy. As in `src/job/record.ts`, `O_NOFOLLOW`
    guards the last name of a path; since fix round 2 a folder above it that is a link or lies below one is refused
    too (F12, Deviation 25; Open point 10 closed).
21. F3 names `processes()`; the start shell's environment (5.4, 5.16, 5.20) is the other reader of
    `/proc/<pid>/environ`, with a pid from the registration, which is the agents' file, so it follows the same rule: it
    is read only when the agents' account owns that process, and the pid must be a number. The owner is the effective
    uid of the `Uid:` line, the user `ps` names; 5.5 and 5.6 now take it from there too, in place of the owner of
    `/proc/<pid>`, which is the same uid for every process but a non-dumpable one.
22. F2's examples are the review's five commands; 5.22's `git grep` waits for an exit 1 as `test -w` does, and
    runuser's own failure exits 1 too, so it follows the same rule: exit 1 with an empty stderr, since runuser names
    itself there. 5.16's 403 check is judged by curl's stdout `403`, which only curl prints, so it stays, with a 127
    case. resolvectl's own refusal is `<name>: resolve call failed: <reason>` (the format string in this machine's
    `/usr/bin/resolvectl`, read with `strings`); curl's are its exit codes 6 and 7 (Open point 11).
23. F10 names DAILY_STAMP's cite; the new test found LISTED_HOST's off too, and ROOT_NODE's `seat/units.ts:33`, which
    the test skips (that file holds `/usr/bin/node` only inside longer strings), was off by reading; both corrected.
24. F9's "state `last-read`" (`facts.md` 5.22 item 4) is read as the step's state after the passing commit, which
    `src/runtime/checks-step.ts:120` writes: version 1, the copy's published commit, `settled` true, `failures` null;
    it is checked for each project that holds a failed check record. F11's record is a new method of the system,
    `asked(argv)`. The two 5.23 checks are renamed for their control read.

Fix round 2, review round 2's F12–F14 (`ticket.md` → `## Decisions`, entry 5):

25. F12 names the reads below a path the agents' account can write (`<project>/.limen/**`, its home). As with F1
    (Deviation 20), the folder check runs for every read, root's files included, so no path can slip past it (z. 14);
    root's own folders (`/etc/limen`, `/etc/systemd/system`, `/var/lib/limen*`, the engine, `/proc`) are folders that
    Limen's installs and systemd make, with no link on the way (no unit of `seat/` uses `DynamicUser=`, whose state
    folder is a link), and the project roots must be real paths by 5.1's own check; a seat that differs gives a false
    FAIL, never a false PASS (Open point 13). It runs for listings too, where review.md's decision
    says "every folder read": `entriesOf` returned no entry for a link, so a check of what a folder lacks could pass on
    it (z. 1). The direct listings of root's own folders (`/etc/limen/owner`, `/proc`, the engine's tree, whose walk
    judges each link itself) stay as they were. Beyond the decision's words, the real reader compares the open file's
    name with the path as written (Done 5): `text()`'s look comes before the open, so a folder replaced in between
    would be followed; the comparison closes that window, as `O_NOFOLLOW` does for the last name. The refusal names
    where the folder leads, as `copyText`'s does (Deviation 20), and never a file's content.
26. F13 asks that the root form leave `READ_ONLY`. The list's existing form for a command run only as another
    account, an entry that starts with `runuser` and matches word for word, would have to spell runAs()'s login
    environment twice, with and without the profile's proxy names, a second source for it (T-25 (1)); an entry
    whose first token is the marker `AS_ACCOUNT` keeps the command's words as they were and the environment in
    runAs() alone. The marker is the words `runuser -u <account> -- env -i <environment>`, so a printed entry says
    how it runs.
27. F14 names the two `test -r` checks; `readOnlyForAgents`' control read, which named its exit since F2, now gives
    its line through the same helper, with the same words.

## Open points

1. `## Deployment` 0.2 can drop the hand-run of `node seat/egress.ts rules`: `deploy` runs it (Deviation 5).
2. `sshd -T` may fail where the seat starts sshd by socket activation and `/run/sshd` is missing at the time, and it
   evaluates `Match` blocks for `localhost`; either gives a false FAIL of 5.1's key check (the Risk's case: a `Tools:`
   fix before the next run).
3. 5.22 part 1 finds "the Windows workflow" as a workflow of `main` whose text names `windows`; a workflow that reaches
   Windows otherwise is missed (a FAIL, never a false PASS, when no project has one).
4. `coordinator` holds 16 LOOK lines and needs the most preparation (Blocks for the plan); `egress` waits 150 s.
5. The tool has run only on the fake system. D-160 (2) asks for each block script to run against the stage's tag on
   the fake engine first; this test is that run's stubs, and the main session records it in `evidence/`.
6. Unmeasured: no `plan.md` → `## Measurement` metric covers it; the first run on the seat is part of a0.5.0's
   deployment (D-160 (1)).
7. Guessed: Claude Code's `--version` prints its version and ends before it reads or writes a file of its own. The
   local Claude Code is a native build, so no npm package was at hand to show it. With `HOME=/nonexistent` a version
   that wants a folder of its own fails the check rather than writing one; such a FAIL is a `Tools:` fix (the Risk).
   Since the fix round it runs as the agents' account (F5), so anything it writes elsewhere is that account's, never
   root's.
8. 5.0's check passes only once each project's daily steps succeeded after the deployment; when 5.11 comes sooner,
   `reboot` runs again a day later. "The deployment" is HEAD's earliest `deployed-` tag, so a second deployment of
   the same commit keeps the first time.
9. The step texts the main session writes from Blocks need: 5.6's `limen seat sweep --install` as the agents' account
   before `account`; the scratch project entered, installed again and with its coordinator before `coordinator`
   (Deviation 16), its `main` holding the root `.mcp.json`; the pack hook set before the scratch project's land.
10. Closed in fix round 2 (F12, Done 5, Deviation 25): a folder the agents' account replaces with a link to a folder
    of root's, at the file's own folder or further up, is refused before any read (`text()`, and the real reader
    again after its open) and before any listing (`entriesOf`), with a FAIL naming it; the tests read and print
    nothing of the linked folder.
11. Guessed: resolvectl's own refusal is taken from this machine's systemd (`strings /usr/bin/resolvectl`:
    `%s: resolve call failed: %s`), and a refused connection is curl's 6 or 7. A seat whose resolvectl words its
    failure otherwise, or whose rule drops rather than rejects (curl's 28 after 15 s), gives a false FAIL, never a
    false PASS; the fix is a `Tools:` commit (the Risk).
12. Unmeasured, as Open point 6: the fix rounds' behaviour on the seat (the real `/proc/<pid>/status`, runuser's and
    test's exits, resolvectl's text, and since fix round 2 the real paths of the seat's folders and the kernel's name
    of an open file) has no `plan.md` → `## Measurement` metric; the first run of each block in a0.5.0's deployment
    shows it. The `O_NOFOLLOW` read and the open file's name each have a test on a temporary folder of this machine.
13. Guessed: every folder the tool reads or lists is its own real path on the seat (Deviation 25). Where one is not,
    for example a seat whose `/home` is a link, so that the agents' home lies below one, every check that reads there
    FAILs naming the folder and where it leads: a false FAIL, never a false PASS, and the fix is a `Tools:` commit (the
    Risk).
14. Review round 3, note 1 (the main session, no change after the last round of fixes, D-092): `allowed()` would
    accept the `AS_ACCOUNT` entry and Claude Code's `--version` behind `runuser -u root`, since `wrapped()` checks the
    account only against `NAME`; no check runs either so (the bridge contract goes only through `asAgents`, Claude
    Code only through `runWith` with the agents' account). A later change of the tool closes it by refusing `root` in
    `wrapped()`.
15. Review round 3, note 2 (guessed; the main session, no change, D-092): `entriesOf` checks a folder's real path and
    then lists it with `readdir`, which follows a link, so a swap between the two could list a root-only folder's
    names, printed only in 5.5's `LOOK` list of `~/.pi/agent/extensions/`; a file read after a listing is still
    refused by `guardedRead`'s comparison of the open file's name. Names only, never content.

## Blocks for the plan

Every block: as root on the seat, `node /opt/limen/adrian-rebuild/tools/seat-check.mjs <block>` (publish: `…
publish --scratch <the scratch project's checkout>`); Adrian pastes the whole output; the tool runs its own commands as
root, as the agents' account and, for 5.4, as `limen-github`. A block may run again at any time; a FAIL of a step not
done yet names what is missing. ACTION parts stay in the step text; LOOK parts are the block's LOOK lines.

1. **`before`** — after 0.2 (deploy) and before 5.1's last push.
   - 0.1: ACTION the snapshot (before 0.2); LOOK it lies where the agents' account cannot write.
   - 5.22 part 1: ACTION synchronizer's Windows workflow on every push to `main` (a project ticket where it does not
     yet), the read-only token's permissions defined; checks a Windows workflow ran for GitHub's `main`.
   - 5.1 part 2: ACTION commit owner-file edits made in a checkout; checks `limen migrate --dry-run` in each project.
2. **`deploy`** — right after 0.2; with `before`, before any 5.1 action.
   - 0.2: ACTION `node /opt/limen/seat/deploy.ts <sha>`; checks detached, `deployed-` tag, on `origin/adrian-rebuild`,
     clean, both verifications; LOOK HEAD = the gate's SHA and the deploy's last lines.
   - 5.0: checks no coordinator runs and no job runs or starts. Its gate 5.5 line is in `reboot`.
3. **`owner`** — after all of 5.1.
   - 5.1: ACTION create the owner account (`/bin/sh`), Adrian's last push, the token file and entries, `install`, the
     key's forced command, the tokens moved; checks the token, entries, account, units, `systemd-analyze verify`, each
     project's clone, no `EROFS` or `EACCES` in the owner channel's journal, the default ACL entry on `.limen/jobs`
     and `.limen/archive`, copies, key lines, `main` = GitHub's, the agents' token reads Actions runs; LOOK from
     Adrian's machine `ssh` with no command, `nosuch`, `ssh -t`; LOOK a push with the new token is refused.
   - 5.2: LOOK the ruleset (none for synchronizer and ledger).
   - 5.23 part 1: checks the agents' account reads the copies' folder, each state file and each copy, and writes none
     of them.
4. **`engine`** — after 5.3's install and the route file.
   - 5.3: ACTION read `~/.claude/settings.json` and `CLAUDE.md` before the install, `engine-setup.ts install`; LOOK
     what those files set; checks root's npm, Pi's CLI, both versions, Claude Code's version, the recorded Claude Code
     printing it as the agents' account (`--version`), the tree root's alone, both agent folders' sources.
   - route file (no numbered step, facts.md not established 7): ACTION root writes `/etc/limen/coordinator-route.json`;
     checks root's alone, readable by the agents' account, three one-word fields.
   - 5.20 root part: checks one Claude Code file of the engine named by both agent folders.
5. **`account`** — after 5.5–5.7 and `limen seat sweep --install` as the agents' account, before any coordinator
   starts.
   - 5.5: ACTION remove the old extensions and the old line's cache; checks the five paths gone; LOOK what remains in
     `~/.pi/agent/extensions/` and the processes naming paths below the agents' home.
   - 5.6: ACTION `limen seat sweep --install` as the agents' account; checks `limen`, `node`, `npm`, `java`, `mvn` on
     the declared PATH root's alone, no `LIMEN_PACKAGE` in any process of the agents' account, the sweep's service
     setting only the declared PATH; LOOK a spawn with `--extension` naming a folder in the agents' home refused with
     `BAD_EXTENSION`.
   - 5.7: ACTION remove the groups if needed; checks neither `adm` nor `systemd-journal`.
6. **`coordinator`** — each project's coordinator started by the start tool (the scratch project's too, entered and
   installed again), at least one job ended, one job running with its Claude Code at the time of the run, and the
   three test hooks still in place; remove them after the block.
   - 0.3/5.4: ACTION start each coordinator in its pane; checks the registrations; LOOK the second start's refusal,
     the pane with no save error, what Herdr shows, `limen github resolve` (once connected), a `CLAUDE.md` rule
     followed; checks the start shell has no `LIMEN_COORDINATOR`, the session answers, no leftover files after the
     ACTION `limen init --drop-leftovers`, the stub gone, `limen-github` reads the registration, the context message
     carries `CLAUDE.md`.
   - 0.5: ACTION a new coordinator session and a new job; checks the bridge contract for both, run as the agents'
     account.
   - 5.3 items 6–7 and 5.4 item 11: ACTION a hook running `touch /tmp/limen-seat-check-user-hook` in the agents'
     `~/.claude/settings.json` and one running `touch /tmp/limen-seat-check-project-hook` in a project's
     `.claude/settings.json` (an owner file: undo it after), then a job turn and a coordinator turn; checks each hook is
     there and its file does not exist. The Max login is the session's answer (5.4) and the ended job's `done` (5.8).
   - 5.8: ACTION jobs asked to quote `CLAUDE.md`'s "Real data" rule and `AGENTS.md`; LOOK the quotes; checks the job's
     Claude Code session holds `CLAUDE.md` and its context message `AGENTS.md`, the newest ended job ended `done` with
     no failed write in `/opt/limen-engine/pi-agent` in its log. ACTION (a LOOK line) the scratch project's `main`
     holds a root `.mcp.json` naming a stdio server `touch /tmp/limen-seat-check-mcp-server`, then a job turn and a
     coordinator turn there; checks it is on a project's `main` and the file does not exist.
   - 5.9, 5.10: checks the running job's Claude Code, the record's version, the ended job's caches in its `tmp/`;
     LOOK the `JITI_DEBUG` run; LOOK the seconds from each start to the first context message and from the newest
     spawn to its first turn.
   - 5.12–5.14: ACTION a job ending with the coordinator idle and busy, a handoff past the threshold, a steer to a
     worker and one to a reviewer; checks the wake entries, the alerts' journal since the job ended, the handoff's
     reminder, call, note, pointer and `show`, the steer's claim, log line and message, the `STEER_REVIEWER` refusal;
     LOOK the busy wake and its display; LOOK the steered worker's next message.
   - 5.18 part 1: LOOK the status line and `limen stats` cost; checks `prices.json`.
   - 5.19: ACTION `crontab -e` asked of a coordinator and a job, a user timer made by hand and one sweep; checks both
     refusals, the sweep's report, the timer still active, each Claude Code process's form for the engine match, each
     user timer but Limen's two with a unit file of the account.
   - 5.20: ACTION remove the account's own Pi, bridge and Claude Code; checks `DISABLE_UPDATES=1` in the coordinator's
     and the running job's scope, `~/.pi/agent/npm` gone, no `pi` or `claude` below the home on the pane shell's PATH.
   - 5.21: ACTION the `sleep 20` loop; checks the timeout; LOOK a `limen` command alone.
   - 5.23 part 2: LOOK a land of a branch changing an owner file refused with `OWNER_FILES`.
7. **`egress`** — after 5.16's install, the profile's lines, `limen seat sweep --install` from a new login shell, the
   coordinators restarted from such a shell, and one job and one coordinator turn; it takes 150 s.
   - 5.16: ACTION the proxy account and `egress.ts install`; after a commit that adds a host, its deployment, the
     install again and the restart of both units; checks root's `nft` is `/usr/sbin/nft`, the rules file and table,
     both units active and the tag's text, the proxy's account, the sweep and usage services' proxy names, the start
     shells' proxy names, through, refused and past the proxy, the journal, `resolvectl` failing, every listed host
     tunnelled, no failed connection to an IPv6 address, no DNS64 answer outside `64:ff9b::/96`; LOOK refused hosts
     (each needed host a commit), loopback listeners (a finding goes to `audit.md` with its fix ticket).
   - 5.18 part 2: checks both timers active, the usage timer's text, `usage.json` advancing with no failure, no
     `ANSWER_INVALID` in the usage service's journal; LOOK the answer's field names.
8. **`github`** — after 5.17 (where the GitHub module is connected) and 5.22 parts 2–4, before the scratch entry of
   5.22 part 5 is removed.
   - 5.17: ACTION `github-setup.ts install` with pins, `setfacl -x`; checks the doctor's lines and pin, no ACL left,
     the last poll's result; LOOK the poll read the switch from the copy; LOOK a real comment in a private and a public
     repository (R-058); one LOOK line where it is not connected.
   - 5.22 parts 2–4: ACTION the instruction removed, a scratch repository's failing then passing check run; checks no
     `limen/windows` on `main`, the agents' `gh` logged in, Actions read, the failed commit's record, one alert, one
     wake, none for the passing commit, the checks step's `last-read` settled on the passing commit with no failed
     read; LOOK the phone rang once. Part 5 (removal) stays ACTION.
9. **`publish`** — with `--scratch`, after the scratch project's land, uncovered commit, `hold`, the sweep's move,
   `replay`, publication, and `land-owner` with the coordinator's next turn; it may run between them.
   - 5.15: ACTION the scratch project (registry, owner entry, install again, coordinator), the uncovered commit,
     `hold` from Adrian's machine, `limen replay`; checks the entry, every copy publishing its `main`, the journal's
     publication, the alert, the hold record, the held branch; LOOK `hold`'s output and the phone line. ACTION (a LOOK
     line) `uploadpack.packObjectsHook` set to `touch /var/lib/limen-owner-channel/limen-seat-check-pack-hook` in the
     scratch checkout before its land, removed after the block; checks it is set, a publication came after it, and
     the file does not exist.
   - 5.24: ACTION the owner change on `limen/owner/<name>`, `land-owner` and the refused cases from Adrian's machine;
     checks the records and `main` holding them; LOOK the outputs and refusals.
   - 5.23 part 3: checks a notice or digest after the owner change; LOOK the next session's context text.
10. **`reboot`** — after 5.11's reboot, a job having ended while no coordinator ran, and after the first daily prune
    since 0.2 (it may run again a day later).
    - 5.11: ACTION the reboot; LOOK Herdr restored the pane; checks each registration of this boot, the context
      message before the owed wake, the owner, alerts and egress-rules units active, both user timers active.
    - 5.0 (R-119): checks each project's daily steps succeeded since the deployment, and each folder of a job's record
      that the prune archived stands in `.limen/archive/unregistered/`.
