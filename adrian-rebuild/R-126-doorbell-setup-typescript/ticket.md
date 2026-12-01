<!-- PL: Ticket R-126 (z podziału R-059 decyzją D-174): skrypt instalacyjny dzwonka GitHub przechodzi z basha w
`docs/seat/` do narzędzia TypeScript `seat/github-setup.ts` z unitami z typowanych definicji; `poller.env` i sześć
wyjątków `LIMEN_GITHUB_*` zastępuje plik ustawień roota i stałe w kodzie (T-03), a deploy przywraca unity alertów, gdy
po ich zapisie padnie tag. Napisany 1.12 w dzień (`limen-rebuild-59`) z faktów zebranych przez sesję główną; odczytania
sesji w `## Decisions`. Stan: `ready` na noc. -->
# R-126 The doorbell's setup is TypeScript in `seat/`, and deploy puts the units back when its tag fails

## Problem

The GitHub doorbell's root setup is a bash script with two hand-written units in `docs/seat/`, outside tsc, Biome and
the tests; the poller takes its settings from six environment variables that any process of the agents' account can
set; and a deployment whose tag fails after the alerts' units step leaves the new units loaded under the old checkout.

Sources (each quoted as decided):
- A-047 Decision: "Seat code moves from `docs/seat/` into a typed directory (e.g. `seat/`) under `tsc`, biome and
  tests; … `github-setup.sh` and `limen-github.*` belong to the doorbell module."
- D-010: "the seat tools are TypeScript, not shell …; systemd units, the owner channel's forced command and the
  deployment script of D-008 call `node /opt/limen/seat/<tool>.ts` by absolute path (A-025). No `.sh` files in `seat/`
  and `bin/` … Systemd units and nftables rules are generated from typed definitions, with golden tests in `npm run
  check`".
- D-052 (1): "the environment stays readable for … the six `LIMEN_GITHUB_*` names of the poller …; each is an exception
  with its end ticket in the registry of `src/config.ts`". D-174: R-126 replaces "the six `LIMEN_GITHUB_*` exceptions".
- T-03 Rule: "**Settings** (anything that affects agents or limits) come only from the owner files of the published
  copy … and from root-owned seat files; an environment variable never overrides them … **Test knobs** are read only
  in test mode … Code constants serve only mechanics that Adrian does not configure".
- D-107 (R-033 `outcome.md` → Open point 6, `plan.md` → `## Tickets`, R-126's note): "after `seat/deploy.ts`'s units
  step succeeds and the next tag fails, the checkout goes back but the new units stay loaded."
- R-057 `review.md` → Round 2, note 1 (R-126's note): "while the registered exception `LIMEN_GITHUB_STATE_DIR` is read,
  a process of the agents' account that sets it points `github review` or `github work` at a state of its own …;
  R-126 … makes the coordinator side read only the state root's constant."
- R-057 `review.md` → Round 3, note 1 (R-126's note): "the poller's readable copies and poll lock get 0640 only through
  the mode given to `open`, so a umask stricter than 0022 in the poller's unit would make them 0600 and the
  coordinator's reads fail with `GITHUB_STATE`; R-126 … sets `UMask=0027` in the poller's unit or has the poller set
  those files' modes, with a test."
- R-044 OP 9 (R-126's note): "`docs/seat/github-setup.sh` line 92-99 at a0.4.0 grants `limen-github` no traverse on
  `.agents/` and `.agents/limen/` and no read on `limits.json`; the TypeScript setup in `seat/` grants them".

Facts at `260616b`:
- `docs/seat/github-setup.sh` (137 lines) reads `WORKER`, `APP_ID`, `PEM_SOURCE`, `LIMEN_REPO`, `LIMEN_REV`,
  `NODE_SOURCE`, `HERDR_SOURCE` and optional `PINS` from its environment (`:6-17`); it refuses a worker with sudo
  (`:23-26`), stops the timer (`:29-30`), installs Node and Herdr from root-owned sources (`:31-55`), creates the
  `limen-github` group and account and adds the worker to the group (`:57-61`), clones and checks out `/opt/limen`
  (`:62-75`), makes `/etc/limen-github` (0750) and the state (0710) (`:78-80`), installs the key 0600 for the poller
  (`:81-85`), grants the poller traverse on the worker's home, `.limen` and every parent of each registered project
  and read on the registry `<worker home>/.limen/projects` (`:86-104`), writes root's pins (`:105-117`), writes
  `/etc/limen-github/poller.env` with the six names (`:118-126`), writes and validates the sudoers file (`:127-131`),
  installs the two units (`:132-133`), reloads systemd and checks the key is readable (`:134-135`), and leaves the
  timer off (`:136-137`).
- The units: `docs/seat/limen-github.service` (`User=limen-github`, `Environment=PATH=/usr/bin:/usr/local/bin`,
  `EnvironmentFile=/etc/limen-github/poller.env`, `ExecStart=/usr/bin/node /opt/limen/bin/limen github poll`) and
  `docs/seat/limen-github.timer` (`OnBootSec=1min`, `OnUnitInactiveSec=1min`, `Persistent=true`).
- The six exceptions (`src/config.ts:133-158`) are read at `src/integrations/github-poller.ts:227-230`, `:290`, `:749`,
  `:932`, `:947-953`, `:1033`, `src/integrations/github-claims.ts:617` and `src/integrations/github-review.ts:33`
  (`pollerStateRoot`, default `STATE_ROOT` at `:28`); `test/config.test.ts:198-203` holds their `until`.
- The readable copies are written by `atomicWrite(…, { mode: 0o640 })` (`src/integrations/github-poller.ts:266-280`),
  whose mode passes through the process umask.
- The doctor checks the service's `ExecStart`, `FragmentPath`, `DropInPaths` and `User` (`src/integrations/github-doctor.ts:271-281`),
  and its hints name `docs/seat/github-setup.sh` and `docs/seat/limen-github.service` (`:199`, `:281`, `:287`, `:347`,
  `:379-380`, `:418`); `github-claims.ts:675`, `:725`, `:744`, `github-poller.ts:914` and `github-review.ts:73` name the
  script too.
- `seat/deploy.ts`: the alerts' units step runs after every verification and before the tag (`:388-403`); a failure
  calls `returned`, which checks out `previous` and touches no unit (`:409-420`).
- The seat tools share `SeatFailure` and `SeatOutcome` (`seat/tool-outcome.ts:1-23`) and run through
  `seat/program.ts`; `seat/units.ts` renders the alerts' units from typed definitions with golden tests
  (`test/seat/units.test.ts`).
- Docs naming the script or the units: `docs/remote.md:94`, `:111`, `:122`, `:133`, `:144-145`, `:163`;
  `docs/seat/README.md:139`; `docs/seat/agent-setup.md:72`, `:244-268`; `docs/commands.md:196` (the exceptions'
  section); `test/structure.test.ts:760-761`, `:978-980`.

## Change

1. `seat/github-setup.ts` (new), run by root as `node /opt/limen/seat/github-setup.ts install --worker <account>
   --app-id <n> --key <absolute path> [--pin <project root> <owner/repo>]…`, in the pattern of `seat/alerts.ts`
   (`seat/program.ts`, an injected runner, `SeatFailure` and `SeatOutcome`): the script's steps of the facts above in
   the same order and with the same refusals, except the parts `## Decisions` 2 moves out, and with three changes:
   (a) it writes the settings file of Decision 1 in place of `poller.env`, and removes `/etc/limen-github/poller.env`
   when present, naming it in its output; (b) it also grants the poller traverse on each registered project's
   `.agents/` and `.agents/limen/` and read on `.agents/limen/limits.json` (R-044 OP 9); (c) the units come from
   typed definitions (Change 3). Its last line keeps the script's next steps (the timer stays off until the doctor
   passes), naming `seat/github-setup.ts`.
2. The poller's settings (Decision 1): a new module `src/integrations/github-settings.ts` (new) is the one reader of
   `/etc/limen-github/poller.json` through `src/boundary.ts`, version 1: `{ "version": 1, "appId": <integer > 0>,
   "workerUid": <integer > 0>, "projectsFile": <absolute path> }`, refused with `GITHUB_SETTINGS` (class 4, next: root
   runs `seat/github-setup.ts install` again) when missing, unreadable, not root's, writable by group or others, or of
   another shape; the setup writes it with the same module's writer, root-owned, group `limen-github`, 0640. The
   constants: the key `/etc/limen-github/app.pem`, the state root `/var/lib/limen-github/state` and the CLI
   `/opt/limen/bin/limen`. Every read site of the six names in the facts reads the settings or a constant instead.
3. The units: `limen-github.service` and `limen-github.timer` rendered from typed definitions (in `seat/units.ts` or a
   module beside it), each with a golden test: the service as today without `EnvironmentFile=`, the timer as today.
4. The registry of `src/config.ts`: `LIMEN_GITHUB_APP_ID`, `LIMEN_GITHUB_WORKER_UID` and `LIMEN_GITHUB_PROJECTS_FILE`
   become `kind: "removed"` with the replacement `appId`, `workerUid` and `projectsFile in /etc/limen-github/poller.json`;
   `LIMEN_GITHUB_KEY_FILE`, `LIMEN_GITHUB_STATE_DIR` and `LIMEN_GITHUB_LIMEN_BIN` become `kind: "test"`, each carrying
   "a file (folder) in place of" its constant; a new test knob `LIMEN_GITHUB_SETTINGS` carries "a file in place of
   /etc/limen-github/poller.json". `test/config.test.ts` follows.
5. The readable copies and the poll lock get their modes in code, whatever the umask (Decision 4): where the poller
   writes them, the mode is set explicitly after the write; a test runs the write under umask 077 and reads 0640.
6. The doctor: it checks that the settings file is root's, group `limen-github`, 0640, and parses, and that the service
   has no `EnvironmentFile=`; its hints and every text of the facts that names `docs/seat/github-setup.sh` or
   `docs/seat/limen-github.service` name `seat/github-setup.ts` (its `--pin` for a pin).
7. `seat/deploy.ts`: when a step after the alerts' units step fails (the tag), `returned` checks out `previous` and
   then runs that checkout's own alerts' units step for the same account, so the loaded units are the previous
   version's again; its output line says so, or names the units step's failure as the deployment's second error. A
   test fails the tag after the units step and reads the previous version's units in place.
8. Removed with `git rm`: `docs/seat/github-setup.sh`, `docs/seat/limen-github.service`, `docs/seat/limen-github.timer`.
9. Texts: the comment of `seat/tool-outcome.ts:5` names R-082 in place of R-126 (Decision 5); the comment of
   `src/integrations/github-review.ts:150-155` drops the exception (the state root is a constant); `docs/remote.md`,
   `docs/seat/README.md`, `docs/seat/agent-setup.md` and `docs/commands.md` describe `seat/github-setup.ts`, its flags,
   the settings file and the migration; `test/structure.test.ts:760-761` names the new tool's files.
10. Tests: `test/seat/github-setup.test.ts` (new): a run on a fixture seat (an injected runner and a temporary root)
    makes the account, the folders, the key, the ACL grants (with R-044 OP 9's three), the pins, the settings file
    with its owner and mode, the sudoers file and the units, in order; each refusal of the script (no root, a worker
    with sudo, a key in the worker's home, a pin of an unregistered project, a malformed `owner/repo`) refuses before
    any write; a fixture holding an old `poller.env` ends without it. `test/integrations/github-poller.test.ts`,
    `test/integrations/github-claims.test.ts`, `test/integrations/github-doctor.test.ts` and `test/cli/github.test.ts`
    set the test knobs in place of the six names and gain a case each for a missing or foreign settings file.

## Out of scope

- Node's and Herdr's installs and the `/opt/limen` checkout, which the script also did (Decision 2).
- The merge of `SeatFailure` into Limen's error type (Decision 5, R-082).
- R-049's root installs of Pi, the bridge and Claude Code (D-178) and its owner check of `/opt/limen`.
- Connecting the doorbell on the seat: step 5.17, only if it is connected.

## Acceptance

- AC-1: `node --test test/seat/github-setup.test.ts` → exit 0.
- AC-2: `node --test test/seat/units.test.ts` → exit 0.
- AC-3: `node --test test/seat/deploy.test.ts` → exit 0.
- AC-4: `node --test test/integrations/github-poller.test.ts` → exit 0.
- AC-5: `node --test test/integrations/github-claims.test.ts` → exit 0.
- AC-6: `node --test test/integrations/github-doctor.test.ts` → exit 0.
- AC-7: `node --test test/cli/github.test.ts` → exit 0.
- AC-8: `node --test test/config.test.ts` → exit 0.
- AC-9: `node --test test/structure.test.ts` → exit 0.
- AC-10: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-126.fails` → exit 0, its run in
  `outcome.md` → `## Fails before`.
- AC-11: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-126.gate` → exit 0.
- AC-12: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-13: `git grep -n -e 'R-126' -e 'github-setup\.sh' -- src seat test docs` → exit 1.
- AC-14 (judgment): no process of the agents' account can point the poller, `github review` or `github work` at
  another state, key, registry, App or CLI outside test mode; the setup's steps and refusals are the script's, with the
  three changes of Change 1; the deployment's units match its checkout after any failure.

## Migration

The seat runs no doorbell today (step 5.17 applies only if it is connected). Where one is connected, root runs `node
/opt/limen/seat/github-setup.ts install …` again with the same values: it writes `poller.json`, removes `poller.env`
and rewrites both units; the test of Change 10 runs that over a fixture holding the old files. No record, job folder
or project file changes.

## Risk

- The setup is the doorbell's root step and cannot be run here; its order and refusals are checked on a fixture seat
  through the injected runner, and the real ACLs, `visudo -cf` and systemd at step 5.17.
- A test knob is read only in test mode (T-03); a process that sets `LIMEN_TEST_MODE` itself is the accepted test-mode
  boundary of D-052 (3), not a new one.
- The deployment's second units run can itself fail; the error then names both failures, and the checkout is back.

## Rollback

`git revert $(git log --format=%H --grep='^R-126:' adrian-rebuild --)`; on a seat with the doorbell connected, the
earlier script is run again from the reverted checkout, which writes `poller.env` and its units, and
`/etc/limen-github/poller.json` is then unused.

## Decisions

Settled when the ticket was written (2026-12-01, by day, `limen-rebuild-59`; the main session's readings, none of them
taste):
1. What replaces `poller.env` and the six exceptions is settled by T-03 with D-052 (3)'s precedent (`start-gate.json`,
   a root-owned seat file): the App id, the worker's uid and the registry's path are settings of this seat, so they
   live in a root-owned file; the key, the state root and the CLI are fixed by the setup and the release, so they are
   code constants with test knobs. The coordinator side then reads only the state root's constant (R-057's note).
2. The script's installs of Node and Herdr (`docs/seat/github-setup.sh:31-55`) and its clone and checkout of
   `/opt/limen` (`:62-75`) leave the setup: root installs Node and Herdr by `docs/seat/agent-setup.md` before any
   module, and `seat/deploy.ts` owns the checkout since R-012; the setup refuses with a named next step when
   `/opt/limen/bin/limen` or `/usr/bin/node` is missing or not root's, as the script refused a foreign checkout.
3. The service keeps `ExecStart=/usr/bin/node /opt/limen/bin/limen github poll`: D-010's `node /opt/limen/seat/<tool>.ts`
   is for seat tools, while the poll is a Limen command run by root's Node from the root-owned checkout, as the
   sweep's unit runs `limen seat sweep`.
4. Of the note's two ways, the modes are set in code (Change 5), not by `UMask=` in the unit: the guarantee then holds
   for any unit or manual run (z. 14), and a test proves it.
5. `seat/tool-outcome.ts:5` promised Limen's own error type for seat code "with R-059", renamed to R-126 by R-059's
   Change 6 under D-174, which did not list it among R-126's changes; T-01 ("Limen has one error type") makes it debt
   across every seat tool, so it goes to R-082 ("Lint debt, casts and swallowed errors reach zero", T-01), named in
   `## Tickets`, and the new tool uses `SeatFailure` as the others do (T-25).
6. The flags replace the script's environment (`WORKER`, `APP_ID`, `PEM_SOURCE`, `PINS`), as `seat/alerts.ts install
   --account` takes its account; `LIMEN_REPO`, `LIMEN_REV`, `NODE_SOURCE` and `HERDR_SOURCE` go with Decision 2.
7. Review round 1 (2026-12-01, by day, `limen-rebuild-62`; void by `review-guard` for Adrian's edit of
   `.claude/settings.local.json`, its findings checked by the main session; `review.md`), the fixes:
   - F1: every path the setup makes or changes below a folder the poller account owns (its home, the state root, a
     project's state folder, the pin) is checked with `lstat` in validate: a symlink, or a non-folder where a folder
     belongs, is refused with exit 1 naming the path, before any change; in apply, folders are made one level at a
     time and their owner and mode set through a descriptor opened with `O_NOFOLLOW` (`fchown`, `fchmod`), and the pin
     gets its owner and mode on the temporary file's descriptor before the rename, so no path-based `chown` or `chmod`
     runs below a poller-owned folder. Tests: the state root, a project's state folder or the pin as a symlink to a
     folder outside is refused, and the target's owner and mode stay as they were.
   - F2: the ACL step runs `setfacl -P` (symbolic link arguments skipped), and validate refuses, as `seat/alerts.ts`
     does, a registry or a granted path whose real path differs from the path; a test with a symlinked registry.
   - F3: the doctor checks the settings file's owner with the poller's own `settingsOwner()`; a test of a full doctor
     run in test mode.
   - F4: the doctor's `lstat` of the settings file treats only `ENOENT` as absent and names any other error (T-01).
