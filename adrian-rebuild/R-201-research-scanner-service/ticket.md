<!-- PL: Ticket R-201 (etap 8, pierwsza część podziału R-201 według D-255): narzędzie roota `seat/research-account.ts`
instaluje spool pytań badawczych (właściciel: konto research, tryb 1730, domyślny ACL) i usługę skanera na koncie
research, która co minutę skanuje każdą prośbę ze spoola ponownie skanerem R-200 i albo przepisuje ją do własnej
kolejki z trasą z opublikowanej kopii, albo zapisuje odmowę w folderze `refused/`, który czyta R-202. Runner, silnik i
pobieranie źródeł to R-209–R-211. Stan: napisany 10.12 z inwentarza R-201, gotowy. -->

# R-201 The research account's seat tool installs the spool and a service that scans each request again

## Problem

- B2c (gate 2): "A separate research account has an open network and its own Claude login, no access to the repos or
  the agents' home, and writes results to a results directory. Agents only queue a research request; a service outside
  the agents' account scans it (length limit; refusal on known token formats such as `github_pat_`, `sk-ant-`, OAuth
  tokens, and on high-entropy strings; the refusal goes to the coordinator with a reason) and starts the research job."
  G1.11: "module, off by default; the research account, queue and scanner (B2c) belong to it: the rebuild writes them,
  I install them only when I enable it". G2: "On the seat, as separate accounts I set up with tooling the rebuild
  writes".
- D-251 (7), quoted: "A spool folder outside every home, written by the agents' account. A scanner service on the
  research account (outside the agents' account, G2 B2c) refuses a request or moves it out of the spool." (14): "The
  tool takes the name as an argument; Adrian names the account at step 8.2 (G2)."
- D-255 (settled under D-183, D-186 and D-253; `evidence/inventories/R-201.md` §4(b) and §7): R-201 is "the research
  account's seat tool installs the spool and a service that scans each request again"; its choices B1–B6 and B17 as the
  inventory recommends.
- The notes of `## Tickets`: "the scanner service scans every request of the spool again with R-200's `scanQuestion`
  (`src/research/scanner.ts`), since a job of the agents' account can write the spool past `limen research submit`; the
  spool's request is `<spool>/<project id>.<folder>.json` (`src/research/requests.ts`), and the spool folder's owner and
  modes are the install's. A refused request is moved out of the spool with its reason where R-202 reads it." And (R-200
  `review.md` → Round 2, note 1; D-121): `src/research/requests.ts` line 6 and `src/job/job-slots.ts` line 4 speak of
  R-201's service in the present tense; R-201's commit makes them true or rewrites them.
- Today: `RESEARCH_SPOOL = "/var/spool/limen-research"` (`src/research/requests.ts` line 25) is written by the submit
  and read by nothing; no seat tool, unit or service exists for the research account (`git grep -n research -- seat/`
  finds none).
- The seat's pattern for a service on an account of its own (inventory §1.1): `seat/alerts.ts` with the verbs `run`,
  `install --account <name>`, `units --account <name>` (lines 23-25, 351-381), `install` root only with the account's
  own checks (`requireOwnAccount`, lines 1106-1123), probes (lines 111-113), `setfacl`, `placeUnits` with
  `systemd-analyze verify` then `daemon-reload` (lines 1265-1283) and `systemctl enable --now` of the timer; units as
  typed data in `seat/units.ts` (`alertsUnits` lines 48-99, `ownerChannelUnits` lines 134-186 with `UMask=0022` and
  `ReadWritePaths=`); `seat/deploy.ts` `seatServices` (lines 186-224) rewrites each installed service's units at a
  deployment; `seat/accounts.ts` the one passwd lookup.
- The module switch and the routes come from the published copy, which every account reads (`plantLimits` in
  `src/project/limits.ts` line 120 reads the copy's file; `jobRoute` in `src/project/routes.ts` line 94; the copy at
  `/var/lib/limen/published`, `src/project/published-copy.ts` line 46), and a request names its project's root and its
  id, `coordinatorId(root)` (`src/runtime/coordinator-session.ts` line 38).

## Change

1. **The tool** `seat/research-account.ts` (new), root's, in the form of `seat/alerts.ts`, with three verbs:
   - `install --account <research> --agents <agents>`: root only; both accounts exist (`seat/accounts.ts`); refuses a
     research account that is root's (uid 0), the agents' account, or one whose home holds a Limen registry; probes
     `setfacl`, `systemd-analyze` and `systemctl`; makes the spool with `install -d -o <research> -g <the agents'
     primary group> -m 1730 /var/spool/limen-research` and a default ACL `u:<research>:r--` (`setfacl -d -m`), so the
     agents create files they cannot list, and the scanner reads each whatever the agents' umask (B1); places the units
     (verify, put back on failure, `daemon-reload`) and runs `systemctl enable --now` of the timer. A second run changes
     nothing that is already right.
   - `units --account <research>`: writes the units again, the step `seat/deploy.ts` calls (B17).
   - `scan`: the service's run, below.
2. **Units** (`seat/units.ts`): `limen-research-scan.service`, `Type=oneshot`, `User=<research>`, `ExecStart=/usr/bin/node
   /opt/limen/seat/research-account.ts scan`, `StateDirectory=limen-research` with mode 0755 and `UMask=0022` (so the agents'
   sweep reads `refused/`, B4), `ReadWritePaths=/var/spool/limen-research`, `ProtectSystem=strict`, `ProtectHome=yes`,
   `PrivateTmp=yes`, `NoNewPrivileges=yes`, `TimeoutStartSec=120`; `limen-research-scan.timer` every minute
   (`OnBootSec=1min`, `OnUnitInactiveSec=1min`, B6). Lines within 100 characters (T-10).
3. **The scan** (B2–B5), one request at a time in name order, each file's outcome independent of the others:
   - `lstat` only, never following a link: a regular file whose name is `<12 hex>.<folder>.json` (the folder's form of
     `src/research/requests.ts`) and whose size is within the registry's new `research-request-bytes` (16,384, T-10);
     a name ending in `.tmp` (the atomic-write module's temporary file) is left alone; any other entry (a link, a
     folder, a FIFO, an oversized file, a bad name) is removed with one journal line naming its kind, and no refusal,
     since it names no project.
   - the request is read through one reader in `src/research/requests.ts` (T-25: the module of the request's form),
     which refuses a bad field; its `project` must equal `coordinatorId(root)`.
   - a request is refused (code and message, no text of the question, A-008) when its project's module `research` is
     off in the published copy, when the copy names no `researcher` route, or when `scanQuestion` refuses it.
   - a refusal is written to `<state>/refused/<project>.<folder>.json` (`version`, `project`, `folder`, `code`,
     `message`); a passed request is written whole to `<state>/queue/<project>.<folder>.json` with the route read from
     the copy (B5 (a): a request carries no route, T-03); in both cases the spool's file is removed after the write,
     so the queue holds no file the agents own (B3). Every write through the atomic-write module.
4. **Deployment** (`seat/deploy.ts`): a `research` entry in `seatServices`, found by its installed unit's `User=`, as
   the alerts' and the owner channel's are.
5. **The two comments** of R-200's note: `src/research/requests.ts` line 6 now holds (the service takes the request
   out of the spool); `src/job/job-slots.ts` line 4 says what is true at this commit: the question waits in the
   research account's queue, and its run is R-210's.
6. **Docs**: `docs/seat/README.md` gains the research install (the command, what it makes, that the runner and the
   engine come with R-209 and R-210), each sentence true at this commit (D-121); `docs/setup.md`'s generated limits
   table gains the new limit.
7. Tests first, failing at `HEAD` (T-28 (4)), each named after its subject (T-29): `test/seat/research-account.test.ts` (new:
   install's refusals and calls through a recording `Runner`, a second run, and the scan over a temporary spool and
   state folder with `LIMEN_RESEARCH_SPOOL` and a test knob for the state folder: a valid request queued with its
   route and its spool file gone; a secret refused with no question text in the file; a link, a folder, a FIFO, an
   oversized file and a bad name removed; a `.tmp` file left; an id that is not its root's; the module off; no route);
   `test/seat/units.test.ts` (the two units' goldens and widths); `test/seat/deploy.test.ts` (the entry);
   `test/research/requests.test.ts` (new: the reader's refusals); `test/limit-registry.test.ts` (the new limit).

## Out of scope

- The research account's agent folder and login store (R-209), the runner unit, its sandbox and the engine run, and
  what of `queue/` it takes (R-210), the fetch of cited sources (R-211).
- The wake of a refusal, the question's states after `queued`, freeing its slot, re-queueing after a quota reset
  (R-202).
- Creating the account and its login: Adrian's at step 8.2.

## Acceptance

- AC-1: `node --test test/seat/research-account.test.ts test/research/requests.test.ts` → exit 0.
- AC-2: `node --test test/seat/units.test.ts test/seat/deploy.test.ts test/limit-registry.test.ts` → exit 0.
- AC-3: `node --test test/cli/research.test.ts test/research/scanner.test.ts` → exit 0.
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings seat src/research test/seat test/research` → exit 0.
- AC-6: `git grep -n "runs as jobs of the research account" -- src/job/job-slots.ts` → exit 1.
- AC-7 (judgment): no file of the spool reaches the queue without `scanQuestion`, the module switch and the id check;
  no refusal file or journal line holds the question's text; the scan never follows a link in the spool.

## Migration

None: research is off by default (G1.11) and nothing of it exists on the seat before step 8.2; the request stays
version 1 (B5 (a) adds no field).

## Risk

- A job of the agents' account writes the spool directly: the scan here is the guarantee B2c asks for; B2c's
  `accepted-risk` covers a token deliberately encoded.
- The default ACL and the sticky bit behave on the seat as `acl(5)` and `chmod(1)` say: unverified here, a check of
  step 8.2 (T-28 (5)).
- A request that waits in the queue until R-210 exists: research stays off until step 8.2, after R-202.

## Rollback

`git revert $(git log --format=%H --grep='^R-201:' adrian-rebuild)`; on a seat where it was installed,
`systemctl disable --now limen-research-scan.timer` and the unit files removed by Adrian.

## Decisions

Settled by `limen-rebuild-104` on 2026-12-10 under D-183 and D-255, from `evidence/inventories/R-201.md` §4(b), each
Adrian's to overturn:
1. The install takes both names (`--account`, `--agents`), since the spool's group is the agents' primary group
   (D-251 (14)).
2. The size cap of a spool file is 16,384 bytes: a question of 2,000 characters in UTF-8 with its fields stays far
   below it, and a larger file is no request of the submit.
3. The state folder is `limen-research` under `/var/lib` (systemd's `StateDirectory=`), with `queue/` (0700) and
   `refused/` (0755) inside, made by the scan when missing.
4. On the first implementer's `BLOCKED` (2026-12-10): the tool is `seat/research-account.ts` and its test
   `test/seat/research-account.test.ts`, since `seat/research.ts` and `test/seat/research.test.ts` repeat the basenames
   of `src/commands/research.ts` and `test/cli/research.test.ts`, which `test/structure.test.ts` ("TypeScript basenames
   stay unambiguous") refuses; the name is the ticket's title, and R-210 adds its verbs to the same tool. The units keep
   `limen-research-scan.*`.
5. The first implementer's choices within the scope stand: (1) the scan reads the published copy by the project's id
   (`copyRootOf` in `src/project/published-copy.ts`, `copyLimits` in `src/project/limits.ts`, `moduleOnInCopy` in
   `src/project/modules.ts`, `copyJobRoute` in `src/project/routes.ts`, `jobRoute` and it sharing one reader), since
   the old readers resolve the request's root on disk, which `ProtectHome=yes` hides from the research account; (2)
   `AccountEntry` gains `gid` (`seat/accounts.ts`), `makeDurableFolder` a mode (`src/atomic-write.ts`), and the test
   knob `LIMEN_RESEARCH_STATE` (`src/config.ts`); (3) a project with no published copy is refused as `MODULE_OFF`, and
   a validly named request the reader rejects (a bad field, an id that is not its root's) is removed with a journal
   line and no refusal, its reason naming a field, never its value; (4) the reader opens with `O_NOFOLLOW|O_NONBLOCK`,
   checks the kind and size of the open file and reads at most 16,385 bytes; a folder in the spool is removed only by
   `rmdir`, never recursively, and a folder that is not empty stays, the run ending with exit 4 naming it once the
   other files are done; a queue or refusal write replaces a file of its name, so a run after a failed removal writes
   the same.
6. Review round 1, finding 1 (blocking): the spool's mode is 1770, not 1730 (amends B1 and Change 1): the agents'
   primary group gets read on the folder, which `atomicWrite`'s folder sync needs (`syncFolder` opens the folder for
   reading, `src/atomic-write.ts` line 230), and the sticky bit stays, so no account removes another's file. Weighed:
   every request is written by the agents' account itself, one uid, so hiding the listing from it hid nothing it does
   not own; skipping the folder sync for the spool's write would lose the request across a crash and add an exception
   to the one atomic-write module (T-25). The default ACL for the research account's read stays. A test shows the
   install's mode, and `docs/seat/README.md` says it.
7. Review round 1, note 3: the test "a scan takes the spool's files in name order, and a folder it cannot remove fails
   the run with exit 4 once the others are done" becomes two tests, one for the name order and one for the stuck
   folder's exit 4 (T-29 (3)).
