<!-- PL: Wynik ticketu R-201 (szkic implementera): nowe narzędzie roota `seat/research-account.ts` instaluje spool
pytań badawczych (konto research, grupa agentów, tryb 1770, domyślny ACL) i jednostki `limen-research-scan.*`, a jego
`scan` co minutę czyta każdy plik spoola jednym czytnikiem z `src/research/requests.ts` (bez podążania za linkiem) i
zapisuje prośbę z trasą z opublikowanej kopii do `queue/` albo odmowę do `refused/`. Kopię czyta po id projektu, bo
jednostka ukrywa katalogi domowe (Decyzja 5). Runda 2: tryb spoola 1770 zamiast 1730, bo synchronizacja folderu w
zapisie atomowym otwiera katalog do odczytu (Decyzja 6), i test kolejności rozdzielony od testu zablokowanego folderu
(Decyzja 7). Stan: zamknięty; bramka główna 3847/3847 po rundzie 2, recenzja PASS w rundzie 2. -->

# R-201 outcome

## What was done

- Change 1, `seat/research-account.ts` (new; the path of Decision 4), root's tool in the form of `seat/alerts.ts`, with
  three verbs:
  - `install --account <research> --agents <agents>`, flags in either order:
    - It runs as root only and reads both accounts through `seat/accounts.ts`.
    - It refuses (exit 1, nothing run) a research account of uid 0, one that is the agents' account by its name or by
      its uid, and one whose home holds a Limen registry.
    - It probes `setfacl`, `systemd-analyze` and `systemctl` before any change (exit 4 naming the tool).
    - Then it runs `install -d -o <research uid> -g <agents' gid> -m 1770 <spool>` (`-m 1730` before round 2,
      Decision 6) and `setfacl -d -m u:<research>:r-- <spool>`.
    - It places the two units through `placeUnitFiles` (verified, put back on a failure), then `systemctl daemon-reload`
      and `systemctl enable --now limen-research-scan.timer`.
    - A second run writes and verifies no unit and repeats the spool, ACL, reload and enable commands, which change
      nothing that is already right.
  - `units --account <research>`: root only; places the units and reloads; the step `seat/deploy.ts` runs.
  - `scan`: the service's run (Change 3 below). A wrong use exits 2 and prints the three usages.
- Change 2, `seat/units.ts`: `researchUnits(account)` and `researchUnitFiles(account)`, `RESEARCH_SERVICE` and
  `RESEARCH_TIMER`.
  - `limen-research-scan.service` holds: `Type=oneshot`, `User=<account>`, `UMask=0022`,
    `ExecStart=/usr/bin/node /opt/limen/seat/research-account.ts scan`, `StateDirectory=limen-research`,
    `StateDirectoryMode=0755`, `ReadWritePaths=/var/spool/limen-research`, `TimeoutStartSec=120`,
    `NoNewPrivileges=yes`, `ProtectSystem=strict`, `ProtectHome=yes` and `PrivateTmp=yes`.
  - `limen-research-scan.timer` holds: `OnBootSec=1min`, `OnUnitInactiveSec=1min`,
    `Unit=limen-research-scan.service` and `WantedBy=timers.target`.
  - The header line is `# Written by /opt/limen/seat/research-account.ts install; seat/deploy.ts rewrites it at each
    tag.` (97 characters).
  - The spool path and the state folder's name come from `src/research/requests.ts`.
- Change 3, the scan. It takes the spool's names in sorted order and skips names ending in `.tmp`.
  - It `lstat`s each entry. An entry that is no regular file is removed (`rmdir` for a folder, `unlink` otherwise) with
    `removed <name>: <kind>`.
  - A regular file goes through `readSpoolRequest` (below):
    - When the reader finds no request, the file is unlinked with `removed <name>: <why>`, and no refusal is written.
    - A request is checked in this order:
      1. `copyRootOf(project)`: no copy → `MODULE_OFF`.
      2. `moduleOnInCopy(copy, "research")` false → `MODULE_OFF`.
      3. `copyJobRoute(copy, "researcher")` throws `ROUTE_MISSING` → that code and its message.
      4. `scanQuestion(question)`: its code and message.
    - A refused request gets `refuseRequest`; a passed one gets `queueRequest` with the route. Then the spool file is
      unlinked, with `refused <name>: <code>` or `queued <name>`.
  - Every journal line is escaped with `printable`. Any failure of one entry leaves that file in the spool. Once every
    other entry is done, the run ends with exit 4 and names each such file, escaped.
  - A missing or unreadable spool ends the run with exit 4 and names the install.
- `src/research/requests.ts`:
  - `QuestionRequest` (the submit's request type, now written through it), `NoRequest`, `RequestRefusal`.
  - `researchState()` (`/var/lib/limen-research`, test knob `LIMEN_RESEARCH_STATE`) and `RESEARCH_STATE_NAME`.
  - `REQUEST_BYTES` (the registry's `research-request-bytes`).
  - `readSpoolRequest(path)`:
    - the name must be `<12 hex>.<folder>.json`;
    - `open` with `O_RDONLY|O_NOFOLLOW|O_NONBLOCK`; `ELOOP` gives "a symbolic link";
    - `fstat` must show a regular file within `REQUEST_BYTES`; it reads at most 16,385 bytes;
    - a boundary validator (`version` 1, `project` 12 hex, `root` absolute, `folder` of the folder form, `question` a
      string, no other field);
    - the name must equal `<project>.<folder>.json`, and `coordinatorId(root)` must equal `project`.
    - Each reason names a field and what it expects, never a value, and never the name of a field no request has.
  - `entryKind(info)`.
  - `queueRequest(request, route)`: `queue/` 0700, file 0600, the request whole plus `route`.
  - `refuseRequest(request, refusal)`: `refused/` 0755, file 0644, holding `version`, `project`, `folder`, `code` and
    `message`.
  - Both writes go through `atomicWrite` and replace a file of their name. Both folders are made with
    `makeDurableFolder(path, mode)`.
- Change 4, `seat/deploy.ts`: a `research` entry in `seatServices`, found by `User=` of
  `/etc/systemd/system/limen-research-scan.service`, step `seat/research-account.ts units --account <user>`, install
  `node <repo>/seat/research-account.ts install --account <research account> --agents <agents' account>`. The header
  comments name it.
- Change 5, the two comments of R-200's note:
  - `src/research/requests.ts`'s header now says the scan of `seat/research-account.ts` takes the request out of the
    spool. That is true at this commit.
  - `src/job/job-slots.ts` lines 3-5 now say the question waits in the spool or in the research account's queue
    (`seat/research-account.ts`) for its run, which is R-210's.
- Change 6, docs:
  - `docs/seat/README.md` gains `## Research`: the module and the spool, the spool's owner, group, mode and ACL, the
    scan's unit and sandbox, what a request is and the order of the refusals, the `refused/` and `queue/` files, what
    is removed with no refusal, the journal lines, the install steps for step 8.2, the deployment's units step and how
    to stop the scan. It says nothing runs a queued question yet, and that the agent folder, the login, the runner and
    the engine come with R-209 and R-210.
  - `docs/setup.md`'s generated limits table gains `research-request-bytes` (16 KiB).
- The decisions' supporting changes (Decision 5):
  - `src/project/published-copy.ts` `copyRootOf(id)`;
  - `src/project/limits.ts` `copyLimits(copy)` (`limitsText` now takes the file);
  - `src/project/modules.ts` `moduleOnInCopy(copy, module)`;
  - `src/project/routes.ts` `copyJobRoute(copy, role)`, with `jobRoute` and it sharing `routeIn`;
  - `seat/accounts.ts` `AccountEntry.gid`;
  - `src/atomic-write.ts` `makeDurableFolder(path, mode = 0o777)`;
  - `src/config.ts` `LIMEN_RESEARCH_STATE` (kind `test`);
  - `src/limit-registry.ts` `research-request-bytes`: 16,384 bytes, enforced at `src/research/requests.ts`
    `REQUEST_BYTES`, source T-10.
- Change 7, tests:
  - `test/seat/research-account.test.ts` (new, 23 tests since round 2). Through a recording `Runner`: the install's
    calls and units, either flag order, a second run, the refusals (not root, a missing account, uid 0, the agents'
    account by name and by uid, a home with a registry), a missing `setfacl`, `units`, the usages, and the entry point.
  - The same file's scan tests, over a temporary spool, state folder and copies folder (`LIMEN_RESEARCH_SPOOL`,
    `LIMEN_RESEARCH_STATE`, `LIMEN_COPY_ROOT`):
    - a valid request is queued with its route and its spool file is gone;
    - a secret is refused with the scanner's code and message and no question text in the file or the journal;
    - module off, no copy and no researcher route are each refused;
    - a link, a folder, a FIFO, an oversized file and a bad name are removed with their journal lines and no refusal,
      and the link's target stays;
    - a `.tmp` file is left;
    - an id that is not its root's is removed;
    - files are taken in name order; a folder that is not empty stays and fails the run with exit 4 after the others
      (one test for both until round 2, two since, Decision 7);
    - a missing spool.
  - `test/research/requests.test.ts` (new, 10 tests): a valid request; `research-request-bytes` at 16,384 and 16,385
    bytes; bad names; a link; a folder and a FIFO; not JSON and not an object; each refused field, whose reason holds
    no question words; an unknown field; a project or folder that is not the name's; an id that is not its root's.
  - `test/seat/units.test.ts`: the two goldens, widths and the account refusal.
  - `test/seat/deploy.test.ts`: the services list and two research-entry tests.
  - `test/limit-registry.test.ts`: the new limit.
  - `test/config.test.ts`: the knob.
  - `test/seat/accounts.test.ts`: `gid`.

## Proof

Each command was run from the repository root on the final code, with the two old files still present (see Open
points).

| Check | Command | Exit | Tests |
|---|---|---|---|
| AC-1 | `node --test test/seat/research-account.test.ts test/research/requests.test.ts` | 0 | 32, 32 pass, 0 fail |
| AC-2 | `node --test test/seat/units.test.ts test/seat/deploy.test.ts test/limit-registry.test.ts` | 0 | 72, 72 pass, 0 fail |
| AC-3 | `node --test test/cli/research.test.ts test/research/scanner.test.ts` | 0 | 26, 26 pass, 0 fail, 0 skipped |
| AC-4 | `npx tsc --noEmit` | 0 | no output |
| AC-5 | `npx biome check --error-on-warnings seat src/research test/seat test/research` | 0 | 46 files |
| AC-6 | `git grep -n "runs as jobs of the research account" -- src/job/job-slots.ts` | 1 | no line |
| Other changed tests | `node --test test/config.test.ts test/seat/accounts.test.ts` | 0 | 31, 31 pass |
| Biome, wider | `npx biome check --error-on-warnings seat src test docs` | 0 | 446 files |

- Beside the scope (D-161 (a)): `node --test --test-concurrency=4 --test-timeout=180000 test/structure.test.ts
  test/references.test.ts test/templates.test.ts test/atomic-write.test.ts test/boundary.test.ts
  test/project/limits.test.ts test/project/modules.test.ts test/project/routes.test.ts
  test/project/published-copy.test.ts test/research/sources.test.ts test/seat/alerts.test.ts
  test/seat/owner-channel.test.ts test/seat/egress.test.ts test/seat/engine-setup.test.ts
  test/seat/github-setup.test.ts test/help.test.ts test/registry.test.ts` → exit 1: tests 575, pass 574, fail 1.
  - The one failure is "runtime remains dependency-free and TypeScript basenames stay unambiguous" (`455 !== 457`).
  - The repeated basenames are only the two old files: `research.ts` (`seat/research.ts`, `src/commands/research.ts`)
    and `research.test.ts` (`test/cli/research.test.ts`, `test/seat/research.test.ts`).
  - Removing those two files leaves 455 names, all unique.
- `node adrian-rebuild/tools/check.mjs` → exit 0, "0 errors".
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0.
- The full gate was not run here (D-161 (a)); the main session runs it.
- Failures this change caused while it was written:
  - A Biome formatting error in three files, fixed with `biome format`.
  - AC-2's "A-084: the limits section of docs/setup.md equals the table the registry generates" until the table was
    regenerated from `limitTable()`.
  - The basename test: Decision 4 settles it.

## Fails before

The main session's tool on the final test files, `node adrian-rebuild/tools/fails-before.mjs --out <scratch file>
test/seat/research-account.test.ts test/research/requests.test.ts test/seat/units.test.ts test/seat/deploy.test.ts
test/limit-registry.test.ts test/config.test.ts test/seat/accounts.test.ts`, gave exit 0. Its verdict was "… fail at
HEAD (exit 1)" for all seven files: tests 90, pass 81, fail 9. The reasons:

- `test/seat/research-account.test.ts`: `Error [ERR_MODULE_NOT_FOUND]: Cannot find module '…/seat/research-account.ts'`.
- `test/research/requests.test.ts`: `SyntaxError: The requested module '../../src/research/requests.ts' does not provide
  an export named 'readSpoolRequest'`.
- `test/seat/units.test.ts`: `SyntaxError: The requested module '../../seat/units.ts' does not provide an export named
  'RESEARCH_SERVICE'`.
- `test/seat/deploy.test.ts`: 3 fail. These are "D-085, R-055: the seat services are the alerts, the owner channel, the
  GitHub module and the research scan, …", "an installed research scan service makes the deployment run the new
  checkout's units step …" and "without an installed research scan service the deployment says it is not installed
  …".
- `test/limit-registry.test.ts`: "the registry holds research-request-bytes, 16,384 bytes, enforced by REQUEST_BYTES of
  src/research/requests.ts".
- `test/config.test.ts`: "the registry holds every name of R-015's inventory with the kind it gives, and no other name".
- `test/seat/accounts.test.ts`: "the lookup gives the uid, the primary group's id, the home and the login shell …".

The first run, before Decision 4, used the old test path, each file alone with `node --test --test-reporter=spec`. It
gave the same reasons (`ERR_MODULE_NOT_FOUND … seat/research.ts`).

The main session's run (D-146 (7)), `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-201.fails` → exit 0: "test/config.test.ts, test/limit-registry.test.ts,
test/seat/accounts.test.ts, test/seat/deploy.test.ts, test/seat/units.test.ts, test/research/requests.test.ts,
test/seat/research-account.test.ts fail at HEAD (exit 1)". The gate, `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-201.gate` → exit 0: tests 3846, pass 3846; the tools' tests 840, pass 840 (after
Adrian removed the two untracked files of the old paths, which `rm` denied to the sessions).

## Deviations from the ticket

- Decision 4: the tool is `seat/research-account.ts` and its test `test/seat/research-account.test.ts`, not the
  ticket's first paths.
- The unit header says "rewrites it at each tag": "writes it again at each tag" would make the line 101 characters with
  the longer path (T-10).
- Decision 5 records the in-scope choices: the copy read by id, `gid`, the folder mode, the knob, the refusals of a
  project with no copy, the removal of a rejected request, the reader's open and size, `rmdir` only, and replacing
  writes.
- Further choices made here:
  - A refusal uses the existing codes `MODULE_OFF` and `ROUTE_MISSING` (T-18: one word per thing). The `MODULE_OFF`
    message names the switch through `switchPlace("research")`. The `ROUTE_MISSING` message is `copyJobRoute`'s own,
    which names the copy's routes file.
  - A failed read of the copy other than "no copy" (a damaged link, an unreadable limits file) is the environment's: the
    request stays in the spool and the run ends with exit 4.
  - `docs/seat/README.md` names R-209 and R-210 as the ticket asks. It is the first page of `docs/` that names a rebuild
    ticket.

## Unmeasured

- On the seat: the default ACL with the sticky bit and mode 1770 (each file the agents make is readable by the research
  account whatever their umask; the submit's folder sync opens the spool as the agents' account, since round 2),
  `ProtectHome=yes` with `/var/lib/limen/published` readable, and `systemd-analyze verify` of the two units. Deployment step 8.2 (T-28 (5)) covers these; no `plan.md` →
  `## Measurement` ID covers them, so `unmeasured`.
- The journal under systemd (one line per file, exit 4 on a stuck folder): `unmeasured`, step 8.2, no M-NN.

## Open points

1. The two old, untracked files `seat/research.ts` and `test/seat/research.test.ts` (the pre-Decision-4 copy of the
   tool and its test, which the permission system kept me from removing): settled before review round 1, when Adrian
   removed both (`review.md` → Round 1).
2. A refusal file stays in `refused/` after a later request of the same name is queued. Which side clears `refused/` and
   `queue/` is R-202's and R-210's.
3. `src/research/submission.ts`'s header still says "the research account's service is R-201's". That stays true and
   is not one of the two comments of R-200's note, so it is unchanged.

## Round 2 (Decisions 6 and 7)

Review round 1's finding 1 and note 3, as `ticket.md` → Decisions 6 and 7 settle them, and what they force.

- Decision 6, the spool's mode is 1770:
  - `seat/research-account.ts`: `SPOOL_MODE` is `"1770"` (was `"1730"`), so the install runs `install -d -o <research
    uid> -g <agents' gid> -m 1770 <spool>`, and its line `made <spool> …'s with the group of … and mode 1770, …` names
    the new mode from the same constant. The constant's comment gives the reason: the agents' group reads the folder,
    since the atomic-write module's folder sync opens it to read once a request is placed (`src/atomic-write.ts`,
    `syncFolder`); the sticky bit stays; every file there is the agents' account's own.
  - `test/seat/research-account.test.ts`: `installCommands` expects `-m 1770`, which the three install tests that
    compare the calls check ("install makes the spool … and mode 1770, …", "install takes its two flags in either
    order", "install run again …"). The first test's name says 1770, and its comment gives Decision 6's reason.
  - `docs/seat/README.md` → `## Research`: "The spool" says mode 1770, that the agents' account reads the folder, which
    the submit opens to read once it placed a request so the request's name lasts through a crash, that the listing
    shows that account only what it made, and that the sticky bit lets no other account remove a file that is not its
    own; install step 2 shows `-m 1770`.
- Decision 7, the test of two mechanisms is two tests (T-29 (3)), each replacing a part of round 1's "a scan takes the
  spool's files in name order, and a folder it cannot remove fails the run with exit 4 once the others are done":
  - "a scan takes the spool's files in name order, whatever order they were written in": three requests written as
    c, a, b; the run exits 0 and its journal is `queued` a, b, c in that order.
  - "a scan leaves a folder it cannot remove in the spool, takes the files after it, and then exits 4 naming it": a
    folder that is not empty sorts first, a request after it; the run exits 4 with the folder's name and `ENOTEMPTY` on
    stderr, its journal is `queued` of the request, the spool holds only the folder, and the queue only the request.

Fails before (Decision 6, a changed mechanism), with the test changed and the code still at round 1's mode, from the
repository root: `node --test --test-name-pattern="^install" test/seat/research-account.test.ts` → exit 1: tests 9,
pass 6, fail 3. The three failures are the three install tests above, each for the one expected reason, the spool's
call:

```
+   'install -d -o 997 -g 1001 -m 1730 /tmp/limen-research-CdheAZ/spool',
-   'install -d -o 997 -g 1001 -m 1770 /tmp/limen-research-CdheAZ/spool',
```

At `HEAD` the whole file fails already, since `seat/research-account.ts` does not exist there (`## Fails before`).
Decision 7 changes no mechanism, so no test of it was written first.

Proof of round 2 (D-161 (a): the tests of the scope, not the full gate), from the repository root:

| Check | Command | Exit | Tests |
|---|---|---|---|
| AC-1 | `node --test test/seat/research-account.test.ts test/research/requests.test.ts` | 0 | 33, 33 pass, 0 fail |
| AC-2 | `node --test test/seat/units.test.ts test/seat/deploy.test.ts test/limit-registry.test.ts` | 0 | 72, 72 pass, 0 fail |
| AC-3 | `node --test test/cli/research.test.ts test/research/scanner.test.ts` | 0 | 26, 26 pass, 0 fail, 0 skipped |
| AC-4 | `npx tsc --noEmit` | 0 | no output |
| AC-5 | `npx biome check --error-on-warnings seat src/research test/seat test/research` | 0 | 44 files |
| AC-6 | `git grep -n "runs as jobs of the research account" -- src/job/job-slots.ts` | 1 | no line |
| Docs and names | `node --test --test-concurrency=4 test/structure.test.ts test/references.test.ts test/help.test.ts` | 0 | 103, 103 pass, 0 fail |

- `node adrian-rebuild/tools/check.mjs` → exit 0; `npx biome check --error-on-warnings adrian-rebuild` → exit 0.
- AC-5 checks 44 files where round 1 checked 46: the two old files of the open point 1 are gone.

Deviations from the ticket in round 2: none.

Open point of round 2: Node's `readdir` already gives a folder's names in byte order on Linux (libuv sorts them), while
the folder's own order differs: eight files written h to a read back through `opendir` as `b d a f c h g e` and through
`readdir` as `a b c d e f g h` here. So the name-order test holds the scan's order but would pass with the scan's own
`.sort()` removed; it would fail if the scan read the folder unsorted, as through `opendir`. Round 1's test had the
same property.

## The main session's gate after round 2

`node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-201.gate` → exit 0: tests 3847, pass 3847;
the tools' tests 840, pass 840. `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-201.fails`
→ exit 0: the same seven test files fail at HEAD. Review PASS in round 2 (`review.md`).
